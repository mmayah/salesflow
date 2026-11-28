/* SalesFlow cloud sync: Firebase Auth (email+password) + Firestore. localStorage stays as the fast local copy. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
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
 try{await b.commit();if(mtLocal()===mt)localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf.lastsync',lastOk);setSt('☁ تم الحفظ')}catch(e){setSt('⚠ لسه متحفظش');console.warn(e)}}
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(push,1200);setSt('☁ ...')};
async function pullRaw(n){const ps=[];for(let i=0;i<n;i++){const d=await getDoc(doc(db,'users',uid,'state','c'+i));if(!d.exists())throw new Error('missing chunk');ps.push(d.data().s)}return ps.join('')}
async function applyRemote(m,rerender){const raw=await pullRaw(m.n);JSON.parse(raw);const cur=localStorage.getItem(KEY);if(cur&&cur!==raw)localStorage.setItem('salesflow.prev',cur);
 localStorage.setItem(KEY,raw);localStorage.setItem(MT,String(m.mt));localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('sf.lastsync',lastOk);setSt('☁ تم التحديث');if(rerender&&typeof render==='function')render()}
async function initialSync(){const metaRef=doc(db,'users',uid,'state','meta');const snap=await getDoc(metaRef);
 if(!snap.exists()){let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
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
window.cloudPanel=()=>`<h3>السحابة والحساب</h3><div class=panel><p class=hint>بياناتك محفوظة على السحابة (Firebase) ومتزامنة مع كل أجهزتك اللي داخل بنفس الحساب.</p><p>الحساب: <b dir=ltr>${esc2(email)}</b></p><p>الحالة: <span id=cloudstp>${esc2(st)}</span>${lastOk?'<br><span class=hint>آخر حفظ: '+esc2(new Date(lastOk).toLocaleString('ar-EG'))+'</span>':''}</p><button class=add onclick="cloudSyncNow()">🔄 حفظ ومزامنة دلوقتي</button> <button class="add grey" onclick="cloudSignOut()">تسجيل خروج</button></div>`;
window.lockNow=()=>window.cloudSignOut();
cgate('load');
onAuthStateChanged(auth,async u=>{
 if(!u){uid=null;if(unsub)unsub();cgate('login');return}
 uid=u.uid;email=u.email||'';cgate('load','جاري مزامنة البيانات...');
 try{const ok=await initialSync();if(!ok)return}catch(e){console.warn(e);
  if(e&&e.code==='permission-denied'){cgate('err','الحساب ده مش مسموح له يدخل البيانات.');return}
  if(!localStorage.getItem(KEY)||!mtLocal()){cgate('err','مش قادر أوصل للسحابة. اتأكد من الإنترنت وجرب تاني.');return}setSt('⚠ أوفلاين')}
 ensureBadge();boot();listen()});
