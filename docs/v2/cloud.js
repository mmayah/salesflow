/* SalesFlow v2 cloud: Firebase Auth + Firestore.
   Same project as v1, same accounts. v2 data lives in users/{uid}/state/v2meta + v2c0..v2cN
   so the old app (meta/c0..cN) keeps working untouched. No rules change needed. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,createUserWithEmailAndPassword,updatePassword} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,deleteDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
const ADMIN_UID='IBv8523hxHhA1mFEfS0MZhmVbgr2';
const MT='salesflow.v2.mt',DIRTY='salesflow.v2.dirty';
const DEV=(()=>{let d=localStorage.getItem('sf.dev');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sf.dev',d)}return d})();
let uid=null,email='',unsub=null,timer=null,st='',lastOk=localStorage.getItem('sf2.lastsync')||'';
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mtLocal=()=>+localStorage.getItem(MT)||0;
function setSt(t){st=t;const e=document.getElementById('cloudst');if(e)e.textContent=t;const p=document.getElementById('cloudstp');if(p)p.textContent=t}
function ensureBadge(){if(document.getElementById('cloudst'))return;const h=document.querySelector('.hbtns');if(!h)return;const s=document.createElement('span');s.id='cloudst';s.style.cssText='color:#fff;font-size:12px;align-self:center;opacity:.85';s.textContent=st;h.prepend(s)}
function cgate(mode,msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 let h;
 if(mode==='load')h='<h2>☁ SalesFlow</h2><p class=hint>'+esc2(msg||'جاري التحميل...')+'</p>';
 else if(mode==='mig')h='<h2>📦 تجهيز النسخة الجديدة</h2><p class=hint>'+esc2(msg||'جاري نقل بياناتك...')+'</p>';
 else if(mode==='err')h='<h2>⚠ مشكلة في الاتصال</h2><p class=over>'+esc2(msg)+'</p><button class=add onclick="location.reload()">إعادة المحاولة</button>';
 else h='<h2>🔒 SalesFlow <small>نسخة جديدة ٢</small></h2><form id=cl-form><input name=e type=email placeholder="الإيميل" required dir=ltr autocomplete=username><input name=p type=password placeholder="كلمة السر" required autocomplete=current-password><button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc2(msg)+'</p>':'')+'<p><a href="#" id=cl-forgot>نسيت كلمة السر / أول مرة؟ ابعتلي رابط</a></p>';
 document.getElementById('app').innerHTML='<div class=gate>'+h+'</div>';
 const f=document.getElementById('cl-form');if(f){f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);cgate('load','جاري الدخول...');
   try{await signInWithEmailAndPassword(auth,String(d.get('e')).trim(),String(d.get('p')))}catch(x){cgate('login',errMsg(x))}};
  document.getElementById('cl-forgot').onclick=async ev=>{ev.preventDefault();const e=String(new FormData(f).get('e')||'').trim();if(!e){alert('اكتب الإيميل فوق الأول');return}
   try{await sendPasswordResetEmail(auth,e);alert('لو الإيميل مسجل هيوصلك رابط لتعيين كلمة السر. شوف الـ Inbox والـ Spam.')}catch(x){alert(errMsg(x))}}}}
function errMsg(x){const c=(x&&x.code)||'';if(c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found'))return 'الإيميل أو كلمة السر غلط';if(c.includes('too-many'))return 'محاولات كتير، استنى شوية وجرب تاني';if(c.includes('network'))return 'مفيش إنترنت';if(c.includes('invalid-email'))return 'الإيميل مش مكتوب صح';return 'حصلت مشكلة: '+(c||x)}
function chunks(raw){const out=[];let i=0;while(i<raw.length){let j=Math.min(i+300000,raw.length);if(j<raw.length){const c=raw.charCodeAt(j-1);if(c>=0xD800&&c<=0xDBFF)j--}out.push(raw.slice(i,j));i=j}return out.length?out:['']}
/* ---- v2 chunk io (any uid; admin can write reps, owner writes self) ---- */
async function pushTo(tuid,raw,by){const parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s,i)=>b.set(doc(db,'users',tuid,'state','v2c'+i),{s}));
 b.set(doc(db,'users',tuid,'state','v2meta'),{mt:Date.now(),n:parts.length,by:by||DEV,at:serverTimestamp()});
 await b.commit()}
async function pullFrom(tuid){const m=await getDoc(doc(db,'users',tuid,'state','v2meta'));
 if(!m.exists())return null;const md=m.data(),ps=[];
 for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',tuid,'state','v2c'+i));ps.push(d.exists()?d.data().s:'')}
 return JSON.parse(ps.join(''))}
async function pullOld(tuid){const m=await getDoc(doc(db,'users',tuid,'state','meta'));
 if(!m.exists())return null;const md=m.data(),ps=[];
 for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',tuid,'state','c'+i));ps.push(d.exists()?d.data().s:'')}
 return JSON.parse(ps.join(''))}
async function push(){if(!uid)return;const raw=localStorage.getItem(KEY2)||'';let mt=mtLocal();if(!mt){mt=Date.now();localStorage.setItem(MT,String(mt))}
 setSt('☁ بيتحفظ...');
 try{await pushTo(uid,raw);if(mtLocal()===mt)localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf2.lastsync',lastOk);setSt('☁ تم الحفظ')}catch(e){setSt('⚠ لسه متحفظش');console.warn(e)}}
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(push,1200);setSt('☁ ...')};
async function applyRemote(m,rerender){const S=await pullFrom(uid);if(!S)return;const raw=JSON.stringify(S);
 const cur=localStorage.getItem(KEY2);if(cur&&cur!==raw)localStorage.setItem('salesflow.v2.prev',cur);
 localStorage.setItem(KEY2,raw);localStorage.setItem(MT,String(m.mt));localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf2.lastsync',lastOk);setSt('☁ تم التحديث');if(rerender&&typeof render==='function')render()}
async function initialSync(){const snap=await getDoc(doc(db,'users',uid,'state','v2meta'));
 if(!snap.exists())return 'empty';
 const m=snap.data();
 if(localStorage.getItem(DIRTY)&&mtLocal()>m.mt)await push();
 else if(m.mt>mtLocal()||!localStorage.getItem(KEY2))await applyRemote(m,false);
 else setSt('☁ متزامن');
 return 'ok'}
function listen(){if(unsub)unsub();unsub=onSnapshot(doc(db,'users',uid,'state','v2meta'),s=>{if(!s.exists()||s.metadata.hasPendingWrites)return;const m=s.data();if(m.by===DEV)return;if(m.mt>mtLocal())applyRemote(m,true).catch(e=>console.warn(e))},e=>console.warn(e))}
window.cloudSyncNow=async()=>{if(!uid)return;try{await push()}catch(e){}};
window.cloudSignOut=async()=>{if(localStorage.getItem(DIRTY)){if(!confirm('فيه تعديلات لسه متحفظتش في السحابة. لو خرجت دلوقتي ممكن تضيع. تخرج برضه؟'))return}
 if(unsub)unsub();localStorage.removeItem(KEY2);localStorage.removeItem(MT);localStorage.removeItem(DIRTY);await signOut(auth);location.reload()};
window.lockNow=()=>window.cloudSignOut();
window.cloudChangePw=async(pw)=>{if(!auth.currentUser)throw new Error('سجل دخول الأول');
 try{await updatePassword(auth.currentUser,pw)}catch(x){const c=(x&&x.code)||'';
  if(c.includes('requires-recent-login'))throw new Error('لازم تسجل خروج وتدخل تاني قبل ما تغير كلمة السر (حماية من Firebase)');
  if(c.includes('weak-password'))throw new Error('كلمة السر ضعيفة، لازم ٦ حروف أو أكتر');throw x}};
window.cloudPanel=()=>`<h3>السحابة والحساب</h3><div class=panel><p class=hint>بياناتك محفوظة على السحابة (Firebase) ومتزامنة بين أجهزتك.</p><p>الحساب: <b dir=ltr>${esc2(email)}</b></p><p>الصلاحية: <b>${uid===ADMIN_UID?'مدير (أدمن)':'مندوب'}</b></p><p>الحالة: <span id=cloudstp>${esc2(st)}</span>${lastOk?'<br><span class=hint>آخر حفظ: '+esc2(new Date(lastOk).toLocaleString('ar-EG'))+'</span>':''}</p><button class=add onclick="cloudSyncNow()">🔄 حفظ ومزامنة دلوقتي</button> <button class="add grey" onclick="cloudSignOut()">تسجيل خروج</button></div>`;
/* ---- roles / team ---- */
window.cloudIsAdmin=()=>uid===ADMIN_UID;
async function teamReps(){const s=await getDoc(doc(db,'team',ADMIN_UID));return s.exists()?(s.data().reps||[]):[]}
window.cloudMyName=async()=>{
 if(uid===ADMIN_UID){try{const S=store();return (S.cfg&&S.cfg.ownername)||'محمد'}catch(e){return 'محمد'}}
 try{const reps=await teamReps();const me=reps.find(r=>r.uid===uid);if(me&&me.name)return me.name}catch(e){}
 try{const S=store();return (S.cfg&&S.cfg.repname)||''}catch(e){return ''}};
window.cloudMyUid=()=>uid;
window.cloudTeamList=async()=>{if(!cloudIsAdmin())return[];const reps=await teamReps();
 for(const r of reps){try{const[m,dd]=await Promise.all([getDoc(doc(db,'users',r.uid,'state','v2meta')),getDoc(doc(db,'disabled',r.uid))]);
  r.disabled=dd.exists();r.lastSync=m.exists()&&m.data().at&&m.data().at.toDate?m.data().at.toDate().toISOString():'';r.migrated=m.exists()}catch(e){r.err=1}}
 return reps};
window.cloudRepFetch=async tuid=>{if(!cloudIsAdmin())throw new Error('مش مسموح');return await pullFrom(tuid)};
window.cloudRepSave=async(tuid,S)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');await pushTo(tuid,JSON.stringify(S),'admin-write')};
window.cloudSetDisabled=async(tuid,flag)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 if(flag)await setDoc(doc(db,'disabled',tuid),{at:serverTimestamp(),by:email});
 else await deleteDoc(doc(db,'disabled',tuid))};
window.cloudCreateRep=async(name,em,pw)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 if(!name||!em||!pw)throw new Error('اكتب الاسم والإيميل والباسورد');
 if(String(pw).length<6)throw new Error('الباسورد لازم 6 حروف أو أكتر');
 const reps=await teamReps();if(reps.some(r=>r.email===em))throw new Error('الإيميل ده متسجل لمندوب عندك');
 const sec=initializeApp(FB,'sec'+Date.now()),sa=getAuth(sec);let cred;
 try{cred=await createUserWithEmailAndPassword(sa,em,pw)}catch(x){const c=(x&&x.code)||'';
  if(c.includes('email-already'))throw new Error('الإيميل ده مسجل في النظام قبل كده');
  if(c.includes('invalid-email'))throw new Error('الإيميل مش مكتوب صح');
  if(c.includes('weak-password'))throw new Error('الباسورد ضعيف، لازم 6 حروف أو أكتر');throw x}
 finally{try{await signOut(sa)}catch(e){}}
 const nuid=cred.user.uid;
 /* بذرة v2 للمندوب: نسخة من البيانات الرئيسية + شغل فاضي */
 const master=(typeof masterOf==='function')?masterOf():{areas:[],products:[],reps:[],cfg:{}};
 const sk=Object.assign(emptyState(),{areas:master.areas,products:master.products,reps:master.reps,cfg:Object.assign({},master.cfg,{repname:name})});
 await pushTo(nuid,JSON.stringify(sk),'admin-setup');
 reps.push({uid:nuid,email:em,name,at:new Date().toISOString()});
 await setDoc(doc(db,'team',ADMIN_UID),{reps});
 return nuid};
window.cloudRenameRep=async(tuid,name)=>{if(!cloudIsAdmin())throw new Error('مش مسموح');
 name=String(name||'').trim();if(!name)throw new Error('اكتب الاسم');
 const ref=doc(db,'team',ADMIN_UID),s=await getDoc(ref);const reps=s.exists()?(s.data().reps||[]):[];
 const i=reps.findIndex(r=>r.uid===tuid);if(i<0)throw new Error('المندوب مش في القائمة');
 reps[i]=Object.assign({},reps[i],{name});await setDoc(ref,{reps})};
/* ---- team feed (admin): read all rep states + live-ish refresh on demand ---- */
window.cloudTeamFeed=async()=>{if(!cloudIsAdmin())return null;
 const reps=await cloudTeamList(),data={},errs={};
 for(const r of reps){try{data[r.uid]=await pullFrom(r.uid)}catch(e){data[r.uid]=null;errs[r.uid]=(e&&e.code)||'err'}}
 return {reps,data,errs,at:Date.now()}};
/* ---- migration: old per-user state -> v2 state. Admin runs it for himself + all reps. ---- */
window.cloudMigrate=async(progress)=>{
 const reps=await teamReps();
 const feed={};
 const oldAdmin=await pullOld(uid);
 if(!oldAdmin)throw new Error('مفيش بيانات قديمة على السحابة للحساب ده');
 progress('بنقل بياناتك (الأدمن)...');
 const teamInfo=reps.map(r=>({uid:r.uid,name:r.name}));
 const v2admin=migrateState(oldAdmin,{teamReps:teamInfo,isAdmin:true});
 await pushTo(uid,JSON.stringify(v2admin),'migration');
 localStorage.setItem(KEY2,JSON.stringify(v2admin));localStorage.setItem(MT,String(Date.now()));localStorage.removeItem(DIRTY);
 let done=0,skipped=[];
 for(const r of reps){
  progress('بنقل بيانات المندوب: '+(r.name||'')+'...');
  let oldR=null;try{oldR=await pullOld(r.uid)}catch(e){}
  if(!oldR){skipped.push(r.name||r.email);continue}
  const exists=await getDoc(doc(db,'users',r.uid,'state','v2meta'));
  if(exists.exists()){skipped.push(r.name||r.email);continue}
  const v2r=migrateState(oldR,{teamReps:teamInfo,isAdmin:false,selfUid:r.uid,master:v2admin});
  try{await pushTo(r.uid,JSON.stringify(v2r),'migration');done++}catch(e){skipped.push((r.name||r.email)+' (مشكلة: '+((e&&e.code)||e)+')')}
 }
 return{reps:reps.length,migrated:done,skipped,counts:{customers:(v2admin.customers||[]).length,invoices:(v2admin.invoices||[]).length,products:(v2admin.products||[]).length,areas:(v2admin.areas||[]).length}}};
/* ---- boot ---- */
cgate('load');
onAuthStateChanged(auth,async u=>{
 if(!u){uid=null;if(unsub)unsub();cgate('login');return}
 uid=u.uid;email=u.email||'';
 if(uid!==ADMIN_UID){try{const dd=await getDoc(doc(db,'disabled',uid));if(dd.exists()){await signOut(auth);uid=null;cgate('login','الحساب ده متوقف. كلم مديرك.');return}}catch(e){console.warn(e)}}
 cgate('load','جاري مزامنة البيانات...');
 try{
  const st0=await initialSync();
  if(st0==='empty'){
   if(uid===ADMIN_UID){
    cgate('mig','أول مرة تفتح النسخة الجديدة. بنقل بياناتك من النسخة القديمة تلقائي — النسخة القديمة هتفضل شغالة زي ما هي.');
    try{const r=await cloudMigrate(m=>cgate('mig',m));
     cgate('mig','✅ تم النقل: '+r.counts.customers+' عميل، '+r.counts.invoices+' فاتورة، '+r.counts.products+' منتج، '+r.counts.areas+' منطقة'+(r.reps?' — و '+r.migrated+' من '+r.reps+' مندوب':'')+(r.skipped&&r.skipped.length?'<br>اتخطى: '+esc2(r.skipped.join('، ')):'')+'<br>جاري فتح البرنامج...');
     await new Promise(r2=>setTimeout(r2,1600));
    }catch(e){cgate('err','مشكلة في نقل البيانات: '+((e&&e.message)||e));return}
   }else{
    /* مندوب قبل ما الأدمن يجهز نسخته */
    const old=await getDoc(doc(db,'users',uid,'state','meta'));
    if(old.exists()){cgate('err','الأدمن لسه مجهزش النسخة الجديدة ليك. خليه يفتح النسخة الجديدة مرة واحدة (هي نقل كل حاجة لوحده)، وبعدها ادخل هنا تاني. النسخة القديمة شغالة زي ما هي.');await signOut(auth);return}
    const sk=emptyState();localStorage.setItem(KEY2,JSON.stringify(sk));localStorage.setItem(MT,String(Date.now()));await push();
   }
  }
 }catch(e){console.warn(e);
  if(e&&e.code==='permission-denied'){cgate('err','الحساب ده مش مسموح له يدخل البيانات.');return}
  if(!localStorage.getItem(KEY2)||!mtLocal()){cgate('err','مش قادر أوصل للسحابة. اتأكد من الإنترنت وجرب تاني.');return}setSt('⚠ أوفلاين')}
 ensureBadge();boot();listen()});
