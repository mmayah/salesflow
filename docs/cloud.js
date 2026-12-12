/* SalesFlow cloud sync: Firebase Auth (email+password) + Firestore. localStorage stays as the fast local copy. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,createUserWithEmailAndPassword} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,deleteDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
const ADMIN_UID='IBv8523hxHhA1mFEfS0MZhmVbgr2';
const MT='salesflow.mt',DIRTY='salesflow.dirty';
const DEV=(()=>{let d=localStorage.getItem('sf.dev');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sf.dev',d)}return d})();
let uid=null,email='',unsub=null,timer=null,st='',lastOk=localStorage.getItem('sf.lastsync')||'';
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mtLocal=()=>+localStorage.getItem(MT)||0;
function setSt(t){st=t;const e=document.getElementById('cloudst');if(e)e.textContent=t;const p=document.getElementById('cloudstp');if(p)p.textContent=t}
function ensureBadge(){if(document.getElementById('cloudst'))return;const h=document.querySelector('.hbtns');if(!h)return;const s=document.createElement('span');s.id='cloudst';s.style.cssText='color:#fff;font-size:12px;align-self:center;opacity:.85';s.textContent=st;h.prepend(s)}
function cgate(mode,msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';const bc=document.getElementById('bc');if(bc)bc.style.display='none';
 let h;
 if(mode==='load')h='<h2>☁ SalesFlow</h2><p class=hint>'+esc2(msg||'جاري التحميل...')+'</p>';
 else if(mode==='err')h='<h2>⚠ مشكلة في الاتصال</h2><p class=over>'+esc2(msg)+'</p><button class=add onclick="location.reload()">إعادة المحاولة</button>';
 else h='<h2>🔒 SalesFlow</h2><form id=cl-form><input name=e type=email placeholder="الإيميل" required dir=ltr autocomplete=username><input name=p type=password placeholder="كلمة السر" required autocomplete=current-password><button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc2(msg)+'</p>':'')+'<p><a href="#" id=cl-forgot>نسيت كلمة السر / أول مرة؟ ابعتلي رابط</a></p>';
 document.getElementById('app').innerHTML='<div class=gate>'+h+'</div>';
 const f=document.getElementById('cl-form');if(f){f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);cgate('load','جاري الدخول...');
   try{await signInWithEmailAndPassword(auth,String(d.get('e')).trim(),String(d.get('p')))}catch(x){cgate('login',errMsg(x))}};
  document.getElementById('cl-forgot').onclick=async ev=>{ev.preventDefault();const e=String(new FormData(f).get('e')||'').trim();if(!e){alert('اكتب الإيميل فوق الأول');return}
   try{await sendPasswordResetEmail(auth,e);alert('لو الإيميل مسجل هيوصلك رابط لتعيين كلمة السر. شوف الـ Inbox والـ Spam.')}catch(x){alert(errMsg(x))}}}}
function errMsg(x){const c=(x&&x.code)||'';if(c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found'))return 'الإيميل أو كلمة السر غلط';if(c.includes('too-many'))return 'محاولات كتير، استنى شوية وجرب تاني';if(c.includes('network'))return 'مفيش إنترنت';if(c.includes('invalid-email'))return 'الإيميل مش مكتوب صح';return 'حصلت مشكلة: '+(c||x)}
function chunks(raw){const out=[];let i=0;while(i<raw.length){let j=Math.min(i+300000,raw.length);if(j<raw.length){const c=raw.charCodeAt(j-1);if(c>=0xD800&&c<=0xDBFF)j--}out.push(raw.slice(i,j));i=j}return out.length?out:['']}
async function push(){if(!uid)return;const raw=localStorage.getItem(KEY)||'';let mt=mtLocal();if(!mt){mt=Date.now();localStorage.setItem(MT,String(mt))}
 const parts=chunks(raw),b=writeBatch(db);parts.forEach((s,i)=>b.set(doc(db,'users',uid,'state','c'+i),{s}));
 b.set(doc(db,'users',uid,'state','meta'),{mt,n:parts.length,by:DEV,at:serverTimestamp()});setSt('☁ بيتحفظ...');
 try{await b.commit();if(mtLocal()===mt)localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf.lastsync',lastOk);setSt('☁ تم الحفظ')}catch(e){setSt('⚠ محفوظ على الجهاز — هيترفع لوحده');console.warn(e);retryPush()}}
/* round 17: إعادة محاولة الرفع لوحده لما النت يرجع أو ترجع للتطبيق — الشغل في الشارع بيقطع نت */
let retryT=null;
function retryPush(){if(retryT)return;retryT=setTimeout(()=>{retryT=null;
 if(localStorage.getItem(DIRTY)&&uid&&navigator.onLine!==false)push()},20000)}
window.addEventListener('online',()=>{try{if(uid&&localStorage.getItem(DIRTY))push()}catch(e){}});
document.addEventListener('visibilitychange',()=>{try{if(!document.hidden&&uid&&localStorage.getItem(DIRTY))push()}catch(e){}});
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(push,1200);setSt('☁ ...')};
async function pullRaw(n){const ps=[];for(let i=0;i<n;i++){const d=await getDoc(doc(db,'users',uid,'state','c'+i));if(!d.exists())throw new Error('missing chunk');ps.push(d.data().s)}return ps.join('')}
async function applyRemote(m,rerender){const raw=await pullRaw(m.n);JSON.parse(raw);const cur=localStorage.getItem(KEY);if(cur&&cur!==raw)localStorage.setItem('salesflow.prev',cur);
 localStorage.setItem(KEY,raw);localStorage.setItem(MT,String(m.mt));localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf.lastsync',lastOk);setSt('☁ تم التحديث');if(rerender&&typeof render==='function')render()}
async function initialSync(){const metaRef=doc(db,'users',uid,'state','meta');const snap=await getDoc(metaRef);
 if(!snap.exists()){
 if(uid!==ADMIN_UID&&!localStorage.getItem(KEY)){const sk={_id:{},reps:[],products:[],accounts:[],deals:[],targets:[],sales:[],followups:[],ctypes:[],invoices:[],stockmoves:[],purchases:[],returns:[],payments:[],visits:[],accprices:[],cfg:{company_ar:'',company_en:'',cr:'',tax:'',dist:'',invno:1}};localStorage.setItem(KEY,JSON.stringify(sk));localStorage.setItem(MT,String(Date.now()));await push();return true}
 let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  const c=S?`${(S.accounts||[]).length} عميل، ${(S.invoices||[]).length} فاتورة، ${(S.products||[]).length} منتج`:'مفيش بيانات';
  if(!confirm('السحابة فاضية. هترفع بيانات الجهاز ده ('+c+') للسحابة ويبقوا على كل أجهزتك. متابعة؟')){await signOut(auth);return false}
  localStorage.setItem(MT,String(Date.now()));await push();return true}
 const m=snap.data();
 if(localStorage.getItem(DIRTY)&&mtLocal()>m.mt)await push();
 else if(m.mt>mtLocal()||!localStorage.getItem(KEY))await applyRemote(m,false);
 else{setSt('☁ متزامن')}
 return true}
function listen(){if(unsub)unsub();unsub=onSnapshot(doc(db,'users',uid,'state','meta'),s=>{if(!s.exists()||s.metadata.hasPendingWrites)return;const m=s.data();if(m.by===DEV)return;if(m.mt>mtLocal())applyRemote(m,true).catch(e=>console.warn(e))},e=>console.warn(e))}
window.cloudSyncNow=async()=>{if(!uid)return;try{await push()}catch(e){}};
window.cloudSignOut=async()=>{if(localStorage.getItem(DIRTY)){if(!confirm('فيه تعديلات لسه متحفظتش في السحابة. لو خرجت دلوقتي ممكن تضيع. تخرج برضه؟'))return}
 if(unsub)unsub();localStorage.removeItem(KEY);localStorage.removeItem(MT);localStorage.removeItem(DIRTY);await signOut(auth);location.reload()};
window.cloudPanel=()=>`<h3>السحابة والحساب</h3><div class=panel><p class=hint>بياناتك محفوظة على السحابة (Firebase) ومتزامنة مع كل أجهزتك اللي داخل بنفس الحساب.</p><p>الحساب: <b dir=ltr>${esc2(email)}</b></p><p>الصلاحية: <b>${uid===ADMIN_UID?'مدير (أدمن)':'مندوب'}</b></p><p>الحالة: <span id=cloudstp>${esc2(st)}</span>${lastOk?'<br><span class=hint>آخر حفظ: '+esc2(new Date(lastOk).toLocaleString('ar-EG'))+'</span>':''}</p><button class=add onclick="cloudSyncNow()">🔄 حفظ ومزامنة دلوقتي</button> <button class="add grey" onclick="cloudSignOut()">تسجيل خروج</button></div>`;

/* round 5: multi-rep accounts (admin only). Reps are Firebase Auth users created by the admin; each syncs own users/{uid}/state. */
window.cloudIsAdmin=()=>uid===ADMIN_UID;
window.cloudSignedIn=()=>!!uid;
/* round 11: اسم المستخدم الحالي للترحيب. الأدمن اسمه من cfg.ownername أو "محمد"،
   والمندوب اسمه من قائمة الفريق، ولو مش متاح (صلاحيات) يرجع لـ cfg.repname في نسخته. */
window.cloudMyName=async()=>{
 if(uid===ADMIN_UID){try{const S=store();return (S.cfg&&S.cfg.ownername)||'محمد'}catch(e){return 'محمد'}}
 try{const s=await getDoc(doc(db,'team',ADMIN_UID));const reps=s.exists()?(s.data().reps||[]):[];const me=reps.find(r=>r.uid===uid);if(me&&me.name)return me.name}catch(e){}
 try{const S=store();return (S.cfg&&S.cfg.repname)||''}catch(e){return ''}};
async function teamReps(){const s=await getDoc(doc(db,'team',ADMIN_UID));return s.exists()?(s.data().reps||[]):[]}
window.cloudTeamList=async()=>{if(!cloudIsAdmin())return[];const reps=await teamReps();
 for(const r of reps){try{const[m,dd]=await Promise.all([getDoc(doc(db,'users',r.uid,'state','meta')),getDoc(doc(db,'disabled',r.uid))]);
  r.disabled=dd.exists();r.lastSync=m.exists()&&m.data().at&&m.data().at.toDate?m.data().at.toDate().toISOString():''}catch(e){r.err=1}}
 return reps};
window.cloudCreateRep=async(name,em,pw)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 if(!name||!em||!pw)throw new Error('اكتب الاسم والإيميل والباسورد');
 if(String(pw).length<6)throw new Error('الباسورد لازم 6 حروف أو أكتر');
 try{await getDoc(doc(db,'team',ADMIN_UID))}catch(e){throw new Error('صلاحيات السحابة (Firestore Rules) لسه ما اتحدثتش. حدثها من لوحة Firebase الأول.')}
 const reps=await teamReps();if(reps.some(r=>r.email===em))throw new Error('الإيميل ده متسجل لمندوب عندك');
 const sec=initializeApp(FB,'sec'+Date.now()),sa=getAuth(sec);let cred;
 try{cred=await createUserWithEmailAndPassword(sa,em,pw)}catch(x){const c=(x&&x.code)||'';
  if(c.includes('email-already'))throw new Error('الإيميل ده مسجل في النظام قبل كده');
  if(c.includes('invalid-email'))throw new Error('الإيميل مش مكتوب صح');
  if(c.includes('weak-password'))throw new Error('الباسورد ضعيف، لازم 6 حروف أو أكتر');throw x}
 finally{try{await signOut(sa)}catch(e){}}
 const nuid=cred.user.uid,mx=a=>a.reduce((m,x)=>Math.max(m,x.id||0),0);
 let S={};try{S=store()}catch(e){}
 const sk={_id:{products:mx(S.products||[]),ctypes:mx(S.ctypes||[])},reps:[],products:S.products||[],accounts:[],deals:[],targets:[],sales:[],followups:[],ctypes:S.ctypes||[],invoices:[],stockmoves:[],purchases:[],returns:[],payments:[],visits:[],accprices:[],cfg:Object.assign({},S.cfg||{},{repname:name})};
 const raw=JSON.stringify(sk),parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s2,i)=>b.set(doc(db,'users',nuid,'state','c'+i),{s:s2}));
 b.set(doc(db,'users',nuid,'state','meta'),{mt:Date.now(),n:parts.length,by:'admin-setup',at:serverTimestamp()});
 await b.commit();
 reps.push({uid:nuid,email:em,name,at:new Date().toISOString()});
 await setDoc(doc(db,'team',ADMIN_UID),{reps});
 return nuid};
window.cloudSetDisabled=async(tuid,flag)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 if(flag)await setDoc(doc(db,'disabled',tuid),{at:serverTimestamp(),by:email});
 else await deleteDoc(doc(db,'disabled',tuid))};
window.cloudRepFetch=async tuid=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 const m=await getDoc(doc(db,'users',tuid,'state','meta'));if(!m.exists())return null;
 const md=m.data(),ps=[];for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',tuid,'state','c'+i));ps.push(d.exists()?d.data().s:'')}
 return JSON.parse(ps.join(''))};
/* round 10: الأدمن يكتب نسخة مندوب (إرسال عملاء له، أو تنفيذ طلب حذف عميل بعد الموافقة). */
window.cloudRepSave=async(tuid,S)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 const raw=JSON.stringify(S),parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s,i)=>b.set(doc(db,'users',tuid,'state','c'+i),{s}));
 b.set(doc(db,'users',tuid,'state','meta'),{mt:Date.now(),n:parts.length,by:'admin-write',at:serverTimestamp()});
 await b.commit()};
/* round 12: الأدمن يعدل اسم مندوب موجود (الحسابات القديمة)، والاسم بيوصل للمندوب في الترحيب. */
window.cloudRenameRep=async(tuid,name)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 name=String(name||'').trim();if(!name)throw new Error('اكتب الاسم');
 const ref=doc(db,'team',ADMIN_UID),s=await getDoc(ref);const reps=s.exists()?(s.data().reps||[]):[];
 const i=reps.findIndex(r=>r.uid===tuid);if(i<0)throw new Error('المندوب مش في القائمة');
 reps[i]=Object.assign({},reps[i],{name});await setDoc(ref,{reps})};
window.lockNow=()=>window.cloudSignOut();
cgate('load');
onAuthStateChanged(auth,async u=>{
 if(!u){uid=null;if(unsub)unsub();cgate('login');return}
 uid=u.uid;email=u.email||'';
 if(uid!==ADMIN_UID){try{const dd=await getDoc(doc(db,'disabled',uid));if(dd.exists()){await signOut(auth);uid=null;cgate('login','الحساب ده متوقف. كلم مديرك.');return}}catch(e){console.warn(e)}}
 cgate('load','جاري مزامنة البيانات...');
 try{const ok=await initialSync();if(!ok)return}catch(e){console.warn(e);
  if(e&&e.code==='permission-denied'){cgate('err','الحساب ده مش مسموح له يدخل البيانات.');return}
  if(!localStorage.getItem(KEY)||!mtLocal()){cgate('err','مش قادر أوصل للسحابة. اتأكد من الإنترنت وجرب تاني.');return}setSt('⚠ أوفلاين')}
 ensureBadge();boot();listen()});

/* round 7: admin team feed. Each rep's data stays in users/{uid}/state (rules let the admin read all of it).
   The "live" part is a listener on each rep's small meta doc (mt = last save time): when a rep saves,
   the admin page is told and re-pulls that rep's data. No continuous location tracking. */
async function t7repList(){const s=await getDoc(doc(db,'team',ADMIN_UID));const reps=s.exists()?(s.data().reps||[]):[];
 for(const r of reps){try{const[m,dd]=await Promise.all([getDoc(doc(db,'users',r.uid,'state','meta')),getDoc(doc(db,'disabled',r.uid))]);
  r.disabled=dd.exists();const md=m.exists()?m.data():{};r.mt=md.mt||0;
  r.lastSync=md.at&&md.at.toDate?md.at.toDate().toISOString():''}catch(e){r.err=1}}
 return reps}
window.cloudTeamFeed=async()=>{if(!cloudIsAdmin())return null;
 const reps=await t7repList(),data={},errs={};
 for(const r of reps){try{data[r.uid]=await cloudRepFetch(r.uid)}catch(e){data[r.uid]=null;errs[r.uid]=(e&&e.code)||'err'}}
 return {reps,data,errs,at:Date.now()}};
const T7S={unsubs:{},team:null,cb:null};
function t7subs(reps){const want={};(reps||[]).forEach(r=>{want[r.uid]=1});
 for(const u in T7S.unsubs){if(!want[u]){try{T7S.unsubs[u]()}catch(e){};delete T7S.unsubs[u]}}
 for(const u in want){if(T7S.unsubs[u])continue;
  try{T7S.unsubs[u]=onSnapshot(doc(db,'users',u,'state','meta'),s=>{
    if(!s.exists()||s.metadata.hasPendingWrites)return;const m=s.data()||{};
    if(T7S.cb)T7S.cb({reason:'rep',uid:u,mt:m.mt||0})},e=>console.warn(e))}catch(e){console.warn(e)}}}
window.cloudTeamWatch=cb=>{if(!cloudIsAdmin())return;T7S.cb=cb;
 if(T7S.team){try{T7S.team()}catch(e){}}
 T7S.team=onSnapshot(doc(db,'team',ADMIN_UID),s=>{const reps=s.exists()?(s.data().reps||[]):[];t7subs(reps);
  if(T7S.cb)T7S.cb({reason:'team'})},e=>console.warn(e));
 t7repList().then(r=>t7subs(r)).catch(()=>{})};
window.cloudTeamStop=()=>{if(T7S.team){try{T7S.team()}catch(e){};T7S.team=null}
 for(const u in T7S.unsubs){try{T7S.unsubs[u]()}catch(e){}}
 T7S.unsubs={};T7S.cb=null};

/* ---------- round 14: presence + tasks + office reads (مكتب المناديب) ---------- */
window.cloudPresenceBeat=async(name,mode)=>{if(!uid)return;
 try{await setDoc(doc(db,'users',uid,'state','presence'),{at:serverTimestamp(),ms:Date.now(),mode:mode||'open',name:name||'',day:new Date().toISOString().slice(0,10)})}catch(e){}};
window.cloudOfficeRead=async(uids)=>{const out={presence:{},tasks:{},acks:{}};if(!cloudIsAdmin())return out;
 await Promise.all((uids||[]).map(async u=>{
  try{const p=await getDoc(doc(db,'users',u,'state','presence'));out.presence[u]=p.exists()?p.data():null}catch(e){out.presence[u]=null}
  try{const t=await getDoc(doc(db,'users',u,'state','task'));out.tasks[u]=t.exists()?(t.data().items||[]):[]}catch(e){out.tasks[u]=[]}
  try{const a=await getDoc(doc(db,'users',u,'state','taskack'));out.acks[u]=a.exists()?(a.data().ids||{}):{}}catch(e){out.acks[u]={}}
 }));
 return out};
window.cloudTaskSend=async(uids,text)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 const txt=String(text||'').trim();if(!txt)throw new Error('اكتب المهمة');
 const t={id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:txt.slice(0,400),at:Date.now(),by:email||'admin'};
 for(const u of (uids||[])){let items=[];
  try{const d=await getDoc(doc(db,'users',u,'state','task'));if(d.exists())items=(d.data().items||[])}catch(e){}
  items=items.concat([t]).slice(-20);
  await setDoc(doc(db,'users',u,'state','task'),{items})}
 return t};
window.cloudTaskWatch=cb=>{if(!uid)return()=>{};
 return onSnapshot(doc(db,'users',uid,'state','task'),s=>{try{cb(s.exists()?(s.data().items||[]):[])}catch(e){}},e=>console.warn(e))};
window.cloudTaskAck=async(ids)=>{if(!uid)return;
 try{const r=doc(db,'users',uid,'state','taskack');const d=await getDoc(r);const cur=d.exists()?(d.data().ids||{}):{};
  (ids||[]).forEach(i=>{cur[i]=Date.now()});await setDoc(r,{ids:cur})}catch(e){}};
window.cloudTaskAckRead=async()=>{if(!uid)return{};try{const d=await getDoc(doc(db,'users',uid,'state','taskack'));return d.exists()?(d.data().ids||{}):{}}catch(e){return{}}};

/* ---------- round 21: عهدة المندوب على شاشته ----------
   المكتب بيبعت صورة صغيرة من العهدة في مستند المندوب نفسه (users/{uid}/state/custody) والمندوب بيقراها.
   المندوب بيبعت طلب تسليم نقدية في مستنده (users/{uid}/state/custodyreq) والمكتب بيقراه ويمسحه بعد الاستلام.
   مفيش أي كتابة في بيانات المندوب (state/c0..) ولا في نسخة المكتب. */
window.cloudCustodyPush=async(uids,snap)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 const body=Object.assign({},snap||{},{at:Date.now(),by:email||'admin'});
 for(const u of (uids||[])){await setDoc(doc(db,'users',u,'state','custody'),body)}
 return true};
window.cloudCustodyWatch=cb=>{if(!uid)return()=>{};
 return onSnapshot(doc(db,'users',uid,'state','custody'),s=>{try{cb(s.exists()?s.data():null)}catch(e){}},e=>console.warn(e))};
window.cloudCustodyRead=async()=>{if(!uid)return null;try{const d=await getDoc(doc(db,'users',uid,'state','custody'));return d.exists()?d.data():null}catch(e){return null}};
window.cloudCustodyReq=async(req)=>{if(!uid)return;
 await setDoc(doc(db,'users',uid,'state','custodyreq'),{amount:Number(req&&req.amount)||0,note:String((req&&req.note)||'').slice(0,200),day:(req&&req.day)||'',at:Date.now(),by:email||''})};
window.cloudCustodyReqRead=async(uids)=>{const out={};if(!cloudIsAdmin())return out;
 await Promise.all((uids||[]).map(async u=>{try{const d=await getDoc(doc(db,'users',u,'state','custodyreq'));out[u]=d.exists()?d.data():null}catch(e){out[u]=null}}));
 return out};
window.cloudCustodyReqClear=async(u)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 try{await deleteDoc(doc(db,'users',u,'state','custodyreq'))}catch(e){}};
