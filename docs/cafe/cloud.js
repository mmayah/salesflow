/* كافيه cloud: Firebase Auth + Firestore.
   Same project and accounts as SalesFlow. Data lives in users/{uid}/state/cfmeta + cfc0..cfcN
   so v1 (meta/cN) and v2 (v2meta/v2cN) stay untouched. No rules change needed. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
const KEY='cafe.v1',MT='cafe.v1.mt',DIRTY='cafe.v1.dirty';
const DEV=(()=>{let d=localStorage.getItem('sf.dev');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sf.dev',d)}return d})();
let uid=null,unsub=null,timer=null,st='',lastOk=localStorage.getItem('cf.lastsync')||'';
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mtLocal=()=>+localStorage.getItem(MT)||0;
const say=(m)=>window.Swal?window.Swal.fire({icon:'info',text:m,confirmButtonText:'تمام',confirmButtonColor:'#14213d'}):alert(m);
const cfm=async(m,t)=>{if(!window.Swal)return confirm(m);
 const r=await window.Swal.fire({icon:'warning',title:t||'تأكيد',text:m,showCancelButton:true,confirmButtonText:'أخرج',cancelButtonText:'إلغاء',reverseButtons:true,confirmButtonColor:'#14213d',cancelButtonColor:'#5b6472'});
 return !!r.isConfirmed};
function setSt(t){st=t;const e=document.getElementById('cloudst');if(e)e.textContent=t}
function ensureBadge(){if(document.getElementById('cloudst'))return;const h=document.querySelector('.hbtns');if(!h)return;const s=document.createElement('span');s.id='cloudst';s.style.cssText='color:#fff;font-size:12px;align-self:center;opacity:.85';s.textContent=st;h.prepend(s)}
function cgate(mode,msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 let h;
 if(mode==='load')h='<h2>☁ الكافيه</h2><p class=hint>'+esc2(msg||'جاري التحميل...')+'</p>';
 else if(mode==='err')h='<h2>⚠ مشكلة في الاتصال</h2><p class=over>'+esc2(msg)+'</p><button class=add onclick="location.reload()">إعادة المحاولة</button>';
 else h='<h2>🔒 الكافيه <small>كاشير</small></h2><form id=cl-form><input name=e type=email placeholder="الإيميل" required dir=ltr autocomplete=username><input name=p type=password placeholder="كلمة السر" required autocomplete=current-password><button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc2(msg)+'</p>':'')+'<p><a href="#" id=cl-forgot>نسيت كلمة السر / أول مرة؟ ابعتلي رابط</a></p>';
 document.getElementById('app').innerHTML='<div class=gate>'+h+'</div>';
 const f=document.getElementById('cl-form');if(f){f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);cgate('load','جاري الدخول...');
   try{await signInWithEmailAndPassword(auth,String(d.get('e')).trim(),String(d.get('p')))}catch(x){cgate('login',errMsg(x))}};
  document.getElementById('cl-forgot').onclick=async ev=>{ev.preventDefault();const e=String(new FormData(f).get('e')||'').trim();if(!e){say('اكتب الإيميل فوق الأول');return}
   try{await sendPasswordResetEmail(auth,e);say('لو الإيميل مسجل هيوصلك رابط لتعيين كلمة السر. شوف الـ Inbox والـ Spam.')}catch(x){say(errMsg(x))}}}}
function errMsg(x){const c=(x&&x.code)||'';if(c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found'))return 'الإيميل أو كلمة السر غلط';if(c.includes('too-many'))return 'محاولات كتير، استنى شوية وجرب تاني';if(c.includes('network'))return 'مفيش إنترنت';if(c.includes('invalid-email'))return 'الإيميل مش مكتوب صح';return 'حصلت مشكلة: '+(c||x)}
function chunks(raw){const out=[];let i=0;while(i<raw.length){let j=Math.min(i+300000,raw.length);if(j<raw.length){const c=raw.charCodeAt(j-1);if(c>=0xD800&&c<=0xDBFF)j--}out.push(raw.slice(i,j));i=j}return out.length?out:['']}
async function pushRaw(raw){const parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s,i)=>b.set(doc(db,'users',uid,'state','cfc'+i),{s}));
 b.set(doc(db,'users',uid,'state','cfmeta'),{mt:Date.now(),n:parts.length,by:DEV,at:serverTimestamp()});
 await b.commit()}
async function pullRaw(){const m=await getDoc(doc(db,'users',uid,'state','cfmeta'));
 if(!m.exists())return null;const md=m.data(),ps=[];
 for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',uid,'state','cfc'+i));ps.push(d.exists()?d.data().s:'')}
 return JSON.parse(ps.join(''))}
async function push(){if(!uid)return;const raw=localStorage.getItem(KEY)||'';let mt=mtLocal();if(!mt){mt=Date.now();localStorage.setItem(MT,String(mt))}
 setSt('☁ بيتحفظ...');
 try{await pushRaw(raw);if(mtLocal()===mt)localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('cf.lastsync',lastOk);setSt('☁ تم الحفظ')}catch(e){setSt('⚠ لسه متحفظش');console.warn(e)}}
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(push,1200);setSt('☁ ...')};
async function applyRemote(m,rerender){const S=await pullRaw();if(!S)return;const raw=JSON.stringify(S);
 const cur=localStorage.getItem(KEY);if(cur&&cur!==raw)localStorage.setItem('cafe.v1.prev',cur);
 localStorage.setItem(KEY,raw);localStorage.setItem(MT,String(m.mt));localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('cf.lastsync',lastOk);setSt('☁ تم التحديث');if(rerender&&typeof render==='function')render()}
async function initialSync(){const snap=await getDoc(doc(db,'users',uid,'state','cfmeta'));
 if(!snap.exists())return 'empty';
 const m=snap.data();
 if(localStorage.getItem(DIRTY)&&mtLocal()>m.mt)await push();
 else if(m.mt>mtLocal()||!localStorage.getItem(KEY))await applyRemote(m,false);
 else setSt('☁ متزامن');
 return 'ok'}
function listen(){if(unsub)unsub();unsub=onSnapshot(doc(db,'users',uid,'state','cfmeta'),s=>{if(!s.exists()||s.metadata.hasPendingWrites)return;const m=s.data();if(m.by===DEV)return;if(m.mt>mtLocal())applyRemote(m,true).catch(e=>console.warn(e))},e=>console.warn(e))}
window.cloudSyncNow=async()=>{if(!uid)return;try{await push()}catch(e){}};
window.cloudSignOut=async()=>{if(localStorage.getItem(DIRTY)){if(!(await cfm('فيه تعديلات لسه متحفظتش في السحابة. لو خرجت دلوقتي ممكن تضيع. تخرج برضه؟','تسجيل خروج؟')))return}
 if(unsub)unsub();localStorage.removeItem(KEY);localStorage.removeItem(MT);localStorage.removeItem(DIRTY);await signOut(auth);location.reload()};
window.cloudPanel=()=>'<h3>الحساب والنسخ</h3><div class=panel><p class=hint>البيانات بتتحفظ تلقائي في السحابة (قاعدة منفصلة عن SalesFlow).'+(lastOk?' آخر حفظ ناجح: '+esc2(lastOk.slice(0,16).replace('T',' ')):'')+'</p><p id=cloudstp class=hint>'+esc2(st)+'</p><button class="add sm" onclick="cloudSyncNow()">حفظ الآن</button> <button class="add sm grey" onclick="cloudSignOut()">تسجيل خروج</button></div>';
onAuthStateChanged(auth,async u=>{
 if(!u){cgate('login');return}
 uid=u.uid;cgate('load','جاري تجهيز بياناتك...');
 try{await initialSync()}catch(e){console.warn(e);cgate('err','مشكلة في قراءة البيانات: '+((e&&e.message)||e));return}
 ensureBadge();listen();
 if(typeof render==='function')render()});
