/* فارما كيور — السحابة (اختيارية).
   البرنامج بيفتح محلي بكلمة سر على الجهاز. السحابة بتربط بس لما المستخدم يطلب
   من الإعدادات. المزامنة **دمج بند بند** مش استبدال: مفيش كتابة فوق بيانات
   موجودة ببيانات فاضية، في أي اتجاه. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
const KEY='cure.v1',MT='cure.v1.mt',DIRTY='cure.v1.dirty',CL='cure.cloud';
const DEV=(()=>{let d=localStorage.getItem('sf.dev');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sf.dev',d)}return d})();
let uid=null,timer=null,st='',lastOk=localStorage.getItem('cure.lastsync')||'',email='';
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mtLocal=()=>+localStorage.getItem(MT)||0;
const clFlag=()=>{try{return JSON.parse(localStorage.getItem(CL))||{}}catch(e){return {}}};
const setCl=f=>localStorage.setItem(CL,JSON.stringify(f));
function setSt(t){st=t;const e=document.getElementById('cloudst');if(e)e.textContent=t}
function ensureBadge(){let e=document.getElementById('cloudst');if(!e){const h=document.querySelector('.hbtns');if(!h)return;e=document.createElement('span');e.id='cloudst';e.style.cssText='color:#fff;font-size:12px;align-self:center;opacity:.85';h.prepend(e)}e.textContent=st}
const COLLS=['customers','invoices','payments','tasks','products','returns'];

/* ---------- مهلة + رسائل واضحة ---------- */
const TMO=()=>+window.__cloudTimeoutMs||18000;
const withTimeout=(pr,ms,label)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>{const e=new Error(label||'timeout');e.code='app/timeout';rej(e)},ms))]);
const authMsg=x=>{
  const c=(x&&x.code)||'';
  if(c==='auth/invalid-credential'||c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-login-credentials')return 'الإيميل أو كلمة السر غلط';
  if(c==='auth/invalid-email')return 'صيغة الإيميل غلط';
  if(c==='auth/network-request-failed')return 'مفيش إنترنت أو الشبكة واقفة';
  if(c==='auth/too-many-requests')return 'محاولات كتير — استنى شوية وجرب تاني';
  if(c==='auth/operation-not-allowed')return 'الدخول بالإيميل مش مفعّل في المشروع';
  if(c==='auth/user-disabled')return 'الحساب موقوف';
  if(c==='auth/requires-recent-login')return 'محتاج تسجيل دخول تاني';
  if(c==='app/timeout')return 'السيرفر مش بيرد بعد '+Math.round(TMO()/1000)+' ثانية — اتأكد من النت وجرب تاني';
  return 'الربط ما نجحش'+(c?' ('+c+')':' — جرب تاني');
};


/* ---------- دمج بند بند ---------- */
function mergeState(L,R){
  const out=JSON.parse(JSON.stringify(R||{}));L=L||{};
  const tombs={};
  (L._del||[]).concat(R&&R._del||[]).forEach(t=>{if(!t||!t.c)return;const k=t.c+'#'+t.id;if(!tombs[k]||(t.mt||0)>(tombs[k].mt||0))tombs[k]=t});
  COLLS.forEach(c=>{
    const a=Array.isArray(L[c])?L[c]:[],b=Array.isArray(out[c])?out[c]:[];
    const m=new Map();b.forEach(r=>m.set(r.id,r));
    a.forEach(r=>{const o=m.get(r.id);if(!o||((r._mt||0)>(o._mt||0)))m.set(r.id,r)});
    out[c]=[...m.values()].filter(r=>{const t=tombs[c+'#'+r.id];return !(t&&(t.mt||0)>=(r._mt||0))});
  });
  /* المحافظات: اتحاد بالاسم + اتحاد المراكز */
  const gm=new Map();
  (out.govs||[]).forEach(g=>gm.set(g.name,{name:g.name,centers:(g.centers||[]).slice()}));
  (L.govs||[]).forEach(g=>{const o=gm.get(g.name);if(!o)gm.set(g.name,{name:g.name,centers:(g.centers||[]).slice()});else{const s=new Set(o.centers);(g.centers||[]).forEach(x=>s.add(x));o.centers=[...s]}});
  out.govs=[...gm.values()];
  /* الإعدادات: القيمة الموجودة ما بتتكتبش عليها قيمة فاضية */
  const lc=L.cfg||{},cfg=Object.assign({},out.cfg||{});
  Object.keys(lc).forEach(k=>{const lv=lc[k],rv=cfg[k];const le=(lv===''||lv==null),re=(rv===''||rv==null);if(le&&re)cfg[k]=lv;else if(!le&&re)cfg[k]=lv});
  out.cfg=cfg;
  out._id=Object.assign({},out._id||{});
  Object.keys(L._id||{}).forEach(k=>{out._id[k]=Math.max(+out._id[k]||0,+L._id[k]||0)});
  out._del=Object.values(tombs);
  return out;
}
function counts(s){const c={};COLLS.forEach(k=>c[k]=(s&&s[k]?s[k].length:0));return c}
function isEmptyData(s){const c=counts(s);return COLLS.every(k=>!c[k])}

/* ---------- قراءة/كتابة السحابة ---------- */
function chunks(raw){const out=[];let i=0;while(i<raw.length){let j=Math.min(i+300000,raw.length);if(j<raw.length){const c=raw.charCodeAt(j-1);if(c>=0xD800&&c<=0xDBFF)j--}out.push(raw.slice(i,j));i=j}return out.length?out:['']}
async function pushRaw(raw){const parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s,i)=>b.set(doc(db,'users',uid,'state','curec'+i),{s}));
 b.set(doc(db,'users',uid,'state','curemeta'),{mt:Date.now(),n:parts.length,by:DEV,at:serverTimestamp()});
 await b.commit()}
async function pullRaw(){const m=await getDoc(doc(db,'users',uid,'state','curemeta'));
 if(!m.exists())return null;const md=m.data(),ps=[];
 for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',uid,'state','curec'+i));ps.push(d.exists()?d.data().s:'')}
 const raw=ps.join('');if(!raw)return null;try{return JSON.parse(raw)}catch(e){return null}}

async function syncNow(manual){
  if(!uid)return;
  setSt('☁ بيتزامن...');
  const MS=Math.min(TMO(),15000);
  try{
    const remote=await withTimeout(pullRaw(),MS,'app/timeout');
    const localRaw=localStorage.getItem(KEY);
    let local=null;try{local=JSON.parse(localRaw||'null')}catch(e){}
    if(!remote&&!local){setSt('☁ مفيش بيانات');return}
    if(!remote){await withTimeout(pushRaw(JSON.stringify(local)),MS,'app/timeout');setSt('☁ اترفع أول مرة');return}
    if(!local){localStorage.setItem(KEY,JSON.stringify(remote));localStorage.setItem(MT,String(Date.now()));localStorage.removeItem(DIRTY);setSt('☁ اتنزل من السحابة');if(typeof render==='function')render();return}
    const merged=mergeState(local,remote);
    const a=JSON.stringify(merged),b=JSON.stringify(remote),l=JSON.stringify(local);
    if(a!==l){localStorage.setItem(KEY,a);localStorage.setItem(MT,String(Date.now()));localStorage.removeItem(DIRTY);if(typeof render==='function')render()}
    if(a!==b){await withTimeout(pushRaw(a),MS,'app/timeout');setSt('☁ اتدمج واترفع')}else setSt('☁ متزامن');
    lastOk=new Date().toISOString();localStorage.setItem('cure.lastsync',lastOk);
    setCl(Object.assign(clFlag(),{linked:true,email:email||clFlag().email||''}));
    if(typeof render==='function'&&/settings/.test(location.hash||''))render();
  }catch(e){try{window.__lastSyncErr=String((e&&e.code||'')+' | '+(e&&e.message||e))}catch(_){}const m=authMsg(e);setSt('⚠ '+m);console.warn(e);if(manual)alert('المزامنة: '+m)}
}
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(syncNow,1500);setSt('☁ ...')};

/* ---------- الربط / الفصل ---------- */
window.cloudLink=async()=>{
  const e=document.getElementById('cle'),p=document.getElementById('clp');
  if(!e||!p)return;const em=e.value.trim(),pw=p.value;
  if(!em||!pw){alert('اكتب الإيميل وكلمة السر');return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){alert('صيغة الإيميل غلط');return}
  setSt('☁ جاري الربط...');
  const re=()=>{if(typeof render==='function')render()};
  re();
  try{
    const cred=await withTimeout(signInWithEmailAndPassword(auth,em,pw),TMO(),'app/timeout');
    uid=cred.user.uid;email=cred.user.email||em;
    setCl(Object.assign(clFlag(),{linked:true,email}));
    ensureBadge();setSt('☁ مربوط — بيتزامن...');re();
    await syncNow(true);
  }catch(x){
    uid=null;email='';
    setCl(Object.assign(clFlag(),{linked:false}));
    setSt('محلي · غير مربوط');
    re();
    alert(authMsg(x));
  }
};
window.cloudUnlink=async()=>{
  if(!confirm('هتفصل السحابة. بياناتك على الجهاز هتفضل زي ما هي، والنسخة السحابية هتفضل موجودة. تكمل؟'))return;
  try{await signOut(auth)}catch(e){}
  uid=null;email='';setCl({linked:false});setSt('محلي · غير مربوط');
  if(typeof render==='function')render();
};
window.cloudForgetPw=async()=>{
  const e=document.getElementById('cle');const em=(e&&e.value.trim())||clFlag().email||'';
  if(!em){alert('اكتب الإيميل الأول');return}
  try{await withTimeout(sendPasswordResetEmail(auth,em),TMO(),'app/timeout');alert('لو الإيميل مسجل هيوصلك رابط. شوف الـInbox والـSpam.')}catch(x){alert(authMsg(x))}
};


/* ---------- بوابة الدخول (زي جاما وBHP) ---------- */
const CLOGO='logo.svg';
function cgate(mode,msg){
  const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
  let h;
  if(mode==='load')h='<img class="bhpmark big" src="'+CLOGO+'" alt="PC"><h2>فارما كيور</h2><p class=hint>'+esc2(msg||'جاري التحميل...')+'</p>';
  else if(mode==='err')h='<h2>⚠ مشكلة في الاتصال</h2><p class=over>'+esc2(msg)+'</p><button class=add onclick="location.reload()">إعادة المحاولة</button>';
  else h='<img class="bhpmark big" src="'+CLOGO+'" alt="PC"><h2>PHARMA CURE <small>فواتير وعملاء</small></h2>'
    +'<form id=cl-form><input name=e type=email placeholder="الإيميل" required dir=ltr autocomplete=username>'
    +'<input name=p type=password placeholder="كلمة السر" required autocomplete=current-password>'
    +'<button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc2(msg)+'</p>':'')
    +'<p><a href="#" id=cl-forgot>نسيت كلمة السر / أول مرة؟ ابعتلي رابط</a></p>';
  const a=document.getElementById('app');if(a)a.innerHTML='<div class=gate>'+h+'</div>';
  const f=document.getElementById('cl-form');
  if(f){f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
      cgate('load','جاري الدخول...');
      try{await withTimeout(signInWithEmailAndPassword(auth,String(d.get('e')).trim(),String(d.get('p'))),TMO(),'app/timeout')}
      catch(x){cgate('login',authMsg(x))}};
    const fo=document.getElementById('cl-forgot');
    if(fo)fo.onclick=async ev=>{ev.preventDefault();const e=String(new FormData(f).get('e')||'').trim();
      if(!e){alert('اكتب الإيميل فوق الأول');return}
      try{await withTimeout(sendPasswordResetEmail(auth,e),TMO(),'app/timeout');alert('لو الإيميل مسجل هيوصلك رابط لتعيين كلمة السر. شوف الـ Inbox والـ Spam.')}
      catch(x){alert(authMsg(x))}};
  }
}
window.cloudSignOut=async()=>{
  if(!confirm('هتخرج من الحساب. البيانات على الجهاز هتفضل زي ما هي، والمزامنة هتوقف لحد ما تدخل تاني. تكمل؟'))return;
  try{await signOut(auth)}catch(e){}
};

/* ---------- لوحة السحابة في الإعدادات ---------- */
window.cloudPanel=()=>{
  const f=clFlag(),linked=!!(uid&&f.linked);
  let h='<div class=sec><h3>السحابة (اختياري)</h3>';
  h+='<p class=hint>البرنامج شغال محلي على الجهاز. لو ربطت السحابة، البيانات بتتزامن بين الأجهزة — <b>دمج بند بند</b>، ومفيش كتابة فوق بيانات موجودة ببيانات فاضية.</p>';
  h+='<p><b>الحالة:</b> '+(linked?'<span style="color:#0f5c4d">مربوط بـ <bdi dir=ltr>'+esc2(f.email||email||'')+'</bdi></span>':'محلي · غير مربوط')+'</p>';
  h+='<p id=cloudst class=hint>'+esc2(st||(linked?'☁ متزامن':'—'))+'</p>';
  if(linked){
    h+='<button class="add sm" onclick="cloudPush&&cloudPush();setTimeout(()=>cloudSyncNow&&0,0)">🔄 مزامنة الآن</button> '
     +'<button class="add sm grey" onclick="cloudUnlink()">فصل السحابة</button>'
     +'<p class=hint>آخر مزامنة: '+esc2(lastOk?lastOk.slice(0,16).replace('T',' '):'—')+'</p>';
  }else{
    h+='<label class=fl>الإيميل<input id=cle type=email dir=ltr autocomplete=username value="'+esc2(f.email||'')+'"></label>'
     +'<label class=fl>كلمة السر<input id=clp type=password autocomplete=current-password></label>'
     +'<button class="add sm" onclick="cloudLink()">🔗 ربط بالسحابة</button> '
     +'<button class="add sm grey" onclick="cloudForgetPw()">نسيت كلمة السر</button>'
     +'<p class=hint>نفس حساب SalesFlow. الربط اختياري — البرنامج بيفتح ويكمل شغل بدون إنترنت.</p>';
  }
  return h+'</div>';
};
window.cloudSyncNow=()=>{syncNow()};
window.cloudUserEmail=()=>email||clFlag().email||'';

/* ---------- البدء ---------- */
let started=false;
window.cureCloudStart=function(){
  if(started)return;started=true;
  onAuthStateChanged(auth,async u=>{
    if(!u){uid=null;email='';setCl(Object.assign(clFlag(),{linked:false}));setSt('');cgate('login');return}
    uid=u.uid;email=u.email||'';
    setCl(Object.assign(clFlag(),{linked:true,email}));
    ensureBadge();
    cgate('load','جاري تجهيز بياناتك...');
    try{await syncNow()}
    catch(e){console.warn(e);cgate('err','مشكلة في قراءة البيانات: '+authMsg(e));return}
    if(typeof render==='function')render();
  });
};
window.cureCloudStart();
