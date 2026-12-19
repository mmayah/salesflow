/* النحاس cloud: Firebase Auth + Firestore.
   نفس مشروع ومستخدمي SalesFlow. البيانات في users/{uid}/state/nhmeta + nhc0..nhcN
   عشان تفضل منفصلة تمامًا عن باقي البرامج. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const FB={apiKey:"AIzaSyCmQnJtVmOTOC_8mYlcUXw_obm9npJVcAo",authDomain:"salesflow-ad591.firebaseapp.com",projectId:"salesflow-ad591",storageBucket:"salesflow-ad591.firebasestorage.app",messagingSenderId:"450219506556",appId:"1:450219506556:web:cea176fd47241a577242f9"};
const app=initializeApp(FB),auth=getAuth(app),db=getFirestore(app);
const KEY='nahhas.v1.demo',MT=KEY+'.mt',DIRTY=KEY+'.dirty';
const DEV=(()=>{let d=localStorage.getItem('sf.dev');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sf.dev',d)}return d})();
let uid=null,unsub=null,timer=null,st='',lastOk=localStorage.getItem('cf.lastsync')||'',shopEmail=localStorage.getItem('cf.shop')||'';
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mtLocal=()=>+localStorage.getItem(MT)||0;
function setSt(t){st=t}
window.cloudPanel=()=>{const u=window.cloudInfo?cloudInfo():{on:false};
 if(!u.on)return '<h3>☁ السحابة</h3><div class=panel><p class=hint>الجهاز ده مش مربوط بحساب المستشفى في السحابة. البيانات بتتحفظ على الجهاز بس، ولو الجهاز باظ بتضيع — اربطه بحساب عشان تتحفظ وتتزامن.</p>'
  +'<form onsubmit="cloudLinkSubmit(event)"><input name=e type=email placeholder="إيميل الحساب (نفس حساب البرامج التانية)" dir=ltr required><input name=p type=password placeholder="كلمة السر" dir=ltr required><button class=add>ربط الجهاز</button></form></div>';
 return '<h3>☁ السحابة</h3><div class=panel><p class=hint>مربوط كـ <b dir=ltr>'+esc2(u.email||'—')+'</b>'+(u.last?' · آخر حفظ: '+esc2(String(u.last).slice(0,16).replace('T',' ')):'')+'</p>'
  +'<p class=hint>'+esc2(u.status||'')+'</p><button class="add sm" onclick="cloudSyncNow()">حفظ الآن</button> <button class="add sm grey" onclick="cloudUnlinkAsk()">فك الربط من الجهاز</button></div>'};
window.cloudLinkSubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);
 const msg=await cloudLink(String(f.get('e')||''),String(f.get('p')||''));
 if(msg){if(window.Swal)Swal.fire({icon:'error',text:msg,confirmButtonText:'تمام'});else alert(msg);return}
 if(window.Swal)Swal.fire({icon:'success',text:'الجهاز اتربط بالسحابة',confirmButtonText:'تمام'});
 if(typeof render==='function')render()};
window.cloudUnlinkAsk=async()=>{const ok=window.Swal?await Swal.fire({icon:'warning',title:'فك الربط؟',text:'البيانات المحلية مش هتتمسح، بس التزامن مع السحابة هيقف.',showCancelButton:true,confirmButtonText:'فك الربط',cancelButtonText:'إلغاء',reverseButtons:true}):{isConfirmed:confirm('فك الربط؟')};
 if(!ok.isConfirmed)return;await cloudUnlink();if(typeof render==='function')render()};
function errMsg(x){const c=(x&&x.code)||'';if(c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found'))return 'الإيميل أو كلمة السر غلط';if(c.includes('too-many'))return 'محاولات كتير، استنى شوية وجرب تاني';if(c.includes('network'))return 'مفيش إنترنت';if(c.includes('invalid-email'))return 'الإيميل مش مكتوب صح';return 'حصلت مشكلة: '+(c||x)}
function chunks(raw){const out=[];let i=0;while(i<raw.length){let j=Math.min(i+300000,raw.length);if(j<raw.length){const c=raw.charCodeAt(j-1);if(c>=0xD800&&c<=0xDBFF)j--}out.push(raw.slice(i,j));i=j}return out.length?out:['']}
async function pushRaw(raw){const parts=chunks(raw),b=writeBatch(db);
 parts.forEach((s,i)=>b.set(doc(db,'users',uid,'state','nhc'+i),{s}));
 b.set(doc(db,'users',uid,'state','nhmeta'),{mt:Date.now(),n:parts.length,by:DEV,at:serverTimestamp()});
 await b.commit()}
async function pullRaw(){const m=await getDoc(doc(db,'users',uid,'state','nhmeta'));
 if(!m.exists())return null;const md=m.data(),ps=[];
 for(let i=0;i<md.n;i++){const d=await getDoc(doc(db,'users',uid,'state','nhc'+i));ps.push(d.exists()?d.data().s:'')}
 return JSON.parse(ps.join(''))}
async function push(){if(!uid)return;const raw=localStorage.getItem(KEY)||'';let mt=mtLocal();if(!mt){mt=Date.now();localStorage.setItem(MT,String(mt))}
 setSt('☁ بيتحفظ...');
 try{await pushRaw(raw);if(mtLocal()===mt)localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('cf.lastsync',lastOk);setSt('☁ تم الحفظ')}catch(e){setSt('⚠ لسه متحفظش');console.warn(e)}}
window.cloudPush=()=>{if(!uid)return;clearTimeout(timer);timer=setTimeout(push,1500);setSt('☁ ...')};
async function applyRemote(m,rerender){const S=await pullRaw();if(!S)return;const raw=JSON.stringify(S);
 const cur=localStorage.getItem(KEY);if(cur&&cur!==raw)localStorage.setItem(KEY+'.prev',cur);
 localStorage.setItem(KEY,raw);localStorage.setItem(MT,String(m.mt));localStorage.removeItem(DIRTY);lastOk=new Date().toISOString();localStorage.setItem('cf.lastsync',lastOk);setSt('☁ تم التحديث');if(rerender&&typeof render==='function')render()}
async function initialSync(){const snap=await getDoc(doc(db,'users',uid,'state','nhmeta'));
 if(!snap.exists()){await push();return 'empty'}
 const m=snap.data();
 if(localStorage.getItem(DIRTY)&&mtLocal()>m.mt)await push();
 else if(m.mt>mtLocal()||!localStorage.getItem(KEY))await applyRemote(m,false);
 else setSt('☁ متزامن');
 return 'ok'}
function listen(){if(unsub)unsub();unsub=onSnapshot(doc(db,'users',uid,'state','nhmeta'),s=>{if(!s.exists()||s.metadata.hasPendingWrites)return;const m=s.data();if(m.by===DEV)return;if(m.mt>mtLocal())applyRemote(m,true).catch(e=>console.warn(e))},e=>console.warn(e))}
window.cloudSyncNow=async()=>{if(!uid)return;try{await push()}catch(e){}};
onAuthStateChanged(auth,async u=>{
 if(!u){uid=null;setSt('☁ غير مربوط');if(typeof window.onCloudState==='function')window.onCloudState(false);return}
 uid=u.uid;shopEmail=u.email||localStorage.getItem('cf.shop')||'';
 if(shopEmail)localStorage.setItem('cf.shop',shopEmail);
 setSt('☁ جاري التحميل...');
 try{await initialSync()}catch(e){console.warn(e);setSt('⚠ مشكلة في قراءة البيانات')}
 listen();
 if(typeof window.onCloudState==='function')window.onCloudState(true);
});
window.cloudLink=async(e,pw)=>{try{await signInWithEmailAndPassword(auth,String(e||'').trim(),String(pw||''));return ''}catch(x){return errMsg(x)}};
window.cloudUnlink=async()=>{if(unsub)unsub();uid=null;await signOut(auth);setSt('☁ غير مربوط');
 if(typeof window.onCloudState==='function')window.onCloudState(false)};
window.cloudInfo=()=>({on:!!uid,email:shopEmail,last:lastOk,status:st});
