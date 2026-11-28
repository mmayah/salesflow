/* SalesFlow round 7: صفحة الفريق للأدمن.
   كل مندوب بياناته محفوظة في نسخته هو على السحابة (users/{uid}/state)، والأدمن عنده صلاحية
   يقرا نسخ الكل (Firestore rules). الصفحة دي بتقرا نسخة كل مندوب وتعرضها للقراءة فقط.
   التحديث شبه مباشر: مستمع Firestore على ملف صغير (meta) لكل مندوب بيقول للصفحة إن في حفظ جديد،
   فبتسحب بيانات المندوب وتترسم تاني في ثواني. مفيش تتبع موقع مستمر: الموقع اللي بيظهر هو موقع
   الزيارة اللي المندوب سجلها، أو آخر مرة فتح فيها البرنامج (لو سمح بالموقع). */
const R7={feed:null,loading:false,err:'',mt:{},lastAt:0,timer:null,sub:false,busy:false,map:null,names:{}};
const T7TABS={dash:'لوحة التحكم',team:'الفريق',today:'ملخص اليوم',alerts:'الإشعارات',visits:'الزيارات',map:'الخريطة والمسار',dormant:'العملاء الواقفين',quote:'عرض سعر',accounts:'العملاء',invoices:'الفواتير',purchases:'المشتريات',returns:'المرتجعات',payments:'التحصيل',statement:'كشف حساب',stock:'المخزون',products:'المنتجات',sales:'المبيعات',report:'التقرير الشهري',targets:'التارجت',pipeline:'الصفقات',followups:'المتابعات',reps:'المناديب',settings:'الإعدادات'};
for(const k in tabs)delete tabs[k];Object.assign(tabs,T7TABS);
REPHIDE.team=1;REPTABBLOCK.team=1;

/* ---------- helpers ---------- */
const t7ago=iso=>{if(!iso)return 'لسه';const t=new Date(iso).getTime();if(!t||isNaN(t))return 'لسه';
 const m=Math.round((Date.now()-t)/60000);if(m<1)return 'دلوقتي';if(m<60)return 'من '+m+' دقيقة';
 const h=Math.round(m/60);if(h<24)return 'من '+h+' ساعة';return 'من '+Math.round(h/24)+' يوم'};
const t7clock=d=>d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const t7hm=v=>{if(v&&v.at){const d=new Date(v.at);if(!isNaN(d))return t7clock(d)}return (v&&v.time)||''};
const t7pad=x=>String(x).padStart(2,'0');
const t7local=d=>d.getFullYear()+'-'+t7pad(d.getMonth()+1)+'-'+t7pad(d.getDate());
const t7today=()=>t7local(new Date());
const t7day=v=>{if(v&&v.at){const d=new Date(v.at);if(!isNaN(d))return t7local(d)}return (v&&v.date)||''};
const t7when=v=>{const d=t7day(v),h=t7hm(v);return (d?fdate(d):'')+(h?' - '+h:'')};
const t7acc=(S,id)=>(S.accounts||[]).find(a=>a.id==id)||{};
const t7pay=(S,id)=>(S.payments||[]).filter(p=>p.account_id==id).reduce((a,p)=>a+(Number(p.amount)||0),0);
const t7visits=S=>(S.visits||[]).slice().sort((a,b)=>String(t7day(b)+' '+t7hm(b)).localeCompare(String(t7day(a)+' '+t7hm(a))));
const t7num=x=>Number(x)||0;
const t7loc=(S,vs)=>{const s=S&&S._seen;if(s&&s.lat&&s.at)return{lat:s.lat,lng:s.lng,at:s.at,seen:1};
 const v=(vs||[]).find(x=>x.lat);return v?{lat:v.lat,lng:v.lng,at:v.at||v.date}:null};
function t7reps(){return (R7.feed&&R7.feed.reps)||[]}
function t7state(u){return R7.feed&&R7.feed.data?R7.feed.data[u]:null}

/* ---------- load + live ---------- */
async function r7pull(){if(!window.cloudTeamFeed)return;if(R7.busy)return;
 if(R7.at&&Date.now()-R7.at<1500)return;R7.at=Date.now();
 R7.busy=true;R7.err='';
 if(!R7.feed){R7.loading=true;try{render()}catch(e){}}
 try{const f=await cloudTeamFeed();R7.feed=f;R7.lastAt=Date.now();R7.mt={};
  for(const r of (f.reps||[]))R7.mt[r.uid]=r.mt||0;
  if(!R7.sub){R7.sub=true;try{cloudTeamWatch(r7note)}catch(e){}}
 }catch(e){R7.err='مش قادر أقرا بيانات المناديب. اتأكد من الإنترنت وإن صلاحيات Firestore منشورة.'}
 R7.loading=false;R7.busy=false;try{render()}catch(e){}}
window.r7load=()=>{R7.busy=false;return r7pull()};
function r7note(ev){if(!ev)return;
 if(ev.reason==='rep'&&ev.uid){if(R7.mt[ev.uid]===ev.mt)return;R7.mt[ev.uid]=ev.mt}
 clearTimeout(R7.timer);
 R7.timer=setTimeout(()=>{if(cur==='team'||cur.indexOf('rep:')===0){R7.busy=false;r7pull()}},1500)}
window.t7open=(uid,name)=>{R7.names[uid]=name||R7.names[uid]||'';go('rep:'+uid)};

/* ---------- rows ---------- */
function t7vrow(r,v,S,team){const a=t7acc(S,v.account_id);
 const d=(v.lat&&a.lat)?distM(a.lat,a.lng,v.lat,v.lng):null;
 const near=(S.cfg&&S.cfg.nearm)||300;
 return '<div class="invrow vcard"><span class=no>🗓️</span><span class=m><b>'+esc(a.name||'-')+'</b> <small>'+esc(PURP[v.purpose]||v.purpose||'')+'</small>'+(team&&r?' <small class=hint>'+esc(r.name||'')+'</small>':'')+
  '<br><small>'+t7when(v)+(v.note?' — '+esc(v.note):'')+'</small>'+
  (v.next?'<br><small>الزيارة الجاية: '+fdate(v.next)+'</small>':'')+
  (v.lat?'<br><small>📍 <a href="'+mapUrl(v.lat,v.lng)+'" target=_blank rel=noopener>الموقع</a>'+(d!=null?' - '+(d<=near?'✅ في موقع العميل ('+fmtM(d)+')':'⚠️ بعيد '+fmtM(d)):'')+'</small>':'<br><small class=hint>من غير موقع</small>')+
  '</span></div>'}
function t7card(r){const S=t7state(r.uid),T0=t7today(),m0=T0.slice(0,7);
 const vs=S?t7visits(S):[],vt=vs.filter(v=>t7day(v)===T0);
 const inv=S?(S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0):[];
 const loc=S?t7loc(S,vs):null;
 return '<div class="invrow vcard"><span class=no>👤</span><span class=m><b>'+esc(r.name||'مندوب')+'</b> '+(r.disabled?'<span class="tag off">موقوف</span>':'<span class=tag>شغال</span>')+
  '<br><small dir=ltr>'+esc(r.email||'')+'</small><br><small>آخر حفظ: '+(r.lastSync?t7ago(r.lastSync):'لسه ما فتحش التطبيق')+'</small>'+
  (S?'<br><small>زيارات النهاردة: <b>'+vt.length+'</b> - عملاء: '+((S.accounts||[]).length)+' - فواتير الشهر: '+inv.length+'</small>':'<br><small class=hint>مفيش بيانات على السحابة لسه</small>')+
  (loc?'<br><small>📍 آخر موقع: '+t7ago(loc.at)+(loc.seen?' (آخر مرة فتح البرنامج)':' (آخر زيارة)')+' <a href="'+mapUrl(loc.lat,loc.lng)+'" target=_blank rel=noopener>خريطة</a></small>':'')+
  (R7.feed&&R7.feed.errs&&R7.feed.errs[r.uid]?'<br><small class=over>⚠️ مش قادر أقرا بياناته من السحابة (صلاحيات)</small>':'')+
  '</span><span class=vbtns><button class="add sm" data-n="'+esc(r.name||'')+'" onclick="t7open(\''+r.uid+'\',this.dataset.n)">صفحة المندوب</button></span></div>'}

/* ---------- team overview ---------- */
V.team=function(){
 if(window.cloudIsAdmin&&!cloudIsAdmin())return '<p class=hint>صفحة الفريق للأدمن بس.</p>';
 if(!R7.feed&&!R7.loading){R7.busy=false;r7pull()}
 else if(R7.feed&&!R7.busy&&Date.now()-R7.lastAt>60000){R7.busy=false;r7pull()}
 const R=t7reps(),T0=t7today(),m0=T0.slice(0,7);
 let vt=0,iCnt=0,iTot=0,pTot=0,cust=0;
 for(const r of R){const S=t7state(r.uid);if(!S)continue;
  vt+=t7visits(S).filter(v=>t7day(v)===T0).length;
  const inv=(S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0);iCnt+=inv.length;iTot+=inv.reduce((a,v)=>a+t7num(v.total),0);
  pTot+=(S.payments||[]).filter(p=>String(p.date).slice(0,7)===m0).reduce((a,p)=>a+t7num(p.amount),0);
  cust+=(S.accounts||[]).length}
 let h='<h3>الفريق</h3>';
 h+='<p class=hint>دي صفحة شغل المناديب. كل مندوب بياناته لوحدها، وانت بتشوفها هنا للقراءة بس. الصفحة بتتحدث لوحدها في ثواني لما مندوب يسجل زيارة أو عميل أو فاتورة وهو متصل. الموقع هو موقع الزيارة، أو آخر مرة فتح فيها البرنامج.</p>';
 h+='<div class=panel><button class=add onclick="r7load()">🔄 تحديث دلوقتي</button> <span class=hint>آخر تحديث: '+(R7.lastAt?t7clock(new Date(R7.lastAt)):'لسه')+'</span>'+(R7.loading?' <span class=hint>- جاري التحميل...</span>':'')+'</div>';
 if(R7.err)h+='<p class=over>'+esc(R7.err)+'</p>';
 const denied=R7.feed&&R7.feed.errs?Object.keys(R7.feed.errs):[];
 if(denied.length)h+='<div class=panel><b class=over>⚠️ في مندوب مش قادر أقرا بياناته</b><p class=hint>صلاحيات Firestore لازم تكون منشورة بالنسخة اللي فيها سطر الأدمن (isAdmin). من Firebase Console: Firestore Database ثم Rules ثم Publish.</p></div>';
 h+='<div class=cards><div class=card><span>المناديب</span><b>'+R.length+'</b></div><div class=card><span>زيارات النهاردة</span><b>'+vt+'</b></div><div class=card><span>عملاء الفريق</span><b>'+cust+'</b></div><div class=card><span>فواتير الشهر</span><b>'+iCnt+'</b></div><div class=card><span>مبيعات الشهر</span><b>'+n(iTot)+'</b></div><div class=card><span>تحصيل الشهر</span><b>'+n(pTot)+'</b></div></div>';
 if(!R.length)h+='<p class=hint>لسه مفيش مناديب. اعمل حساب مندوب من الإعدادات ثم حسابات المناديب.</p>';
 h+=R.map(r=>t7card(r)).join('');
 const feed=[];for(const r of R){const S=t7state(r.uid);if(!S)continue;for(const v of t7visits(S).slice(0,15))feed.push({r,v,S})}
 feed.sort((a,b)=>String(t7day(b.v)+' '+t7hm(b.v)).localeCompare(String(t7day(a.v)+' '+t7hm(a.v))));
 h+='<h3>آخر زيارات الفريق</h3>';
 h+=feed.slice(0,25).map(x=>t7vrow(x.r,x.v,x.S,1)).join('')||'<p class=hint>لسه مفيش زيارات مسجلة من المناديب.</p>';
 return h};

/* ---------- one rep page ---------- */
function t7mapHtml(){return '<div id=map7 class=mapbox><p class=hint>جاري تحميل الخريطة...</p></div>'}
function t7map(points,seen){const el=document.getElementById('map7');if(!el)return;
 m4Load().then(()=>{if(!document.getElementById('map7')||!window.L)return;
  if(R7.map){try{R7.map.remove()}catch(e){}R7.map=null}
  const mp=R7.map=L.map(el,{scrollWheelZoom:false}).setView([30.55,31.0],9);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(mp);
  const pts=[],list=(points||[]).slice(0,80).reverse();
  list.forEach((v,i)=>{const a=v._acc||{};pts.push([v.lat,v.lng]);
   L.marker([v.lat,v.lng],{icon:L.divIcon({className:'',html:'<div class=pin>'+(i+1)+'</div>',iconSize:[26,26]})}).addTo(mp)
    .bindPopup(esc((a.name||'')+' - '+t7when(v)))});
  if(seen&&seen.lat){pts.push([seen.lat,seen.lng]);L.circleMarker([seen.lat,seen.lng],{radius:8,color:'#e63946'}).addTo(mp).bindPopup('آخر ظهور '+t7ago(seen.at))}
  if(pts.length>1)L.polyline(pts,{color:'#14213d',weight:2,dashArray:'5 6'}).addTo(mp);
  if(pts.length)mp.fitBounds(pts,{padding:[30,30],maxZoom:15});setTimeout(()=>mp.invalidateSize(),200);
 }).catch(()=>{const e2=document.getElementById('map7');if(e2)e2.innerHTML='<p class=hint>الخريطة محتاجة إنترنت. الزيارات تحت شغالة عادي.</p>'})}

function repPage(uid){const r=t7reps().find(x=>x.uid===uid)||{uid,name:R7.names[uid]||'مندوب',email:''};
 const S=t7state(uid),T0=t7today(),m0=T0.slice(0,7);
 let h='<div class=noprint><button class="add grey" onclick="go(\'team\')">رجوع للفريق</button> <button class=add onclick="r7load()">🔄 تحديث</button></div>';
 h+='<h3>'+esc(r.name||R7.names[uid]||'مندوب')+' '+(r.disabled?'<span class="tag off">موقوف</span>':'<span class=tag>شغال</span>')+'</h3>';
 if(r.email)h+='<p class=hint dir=ltr>'+esc(r.email)+'</p>';
 h+='<p class=hint>آخر حفظ على السحابة: '+(r.lastSync?t7ago(r.lastSync)+' ('+fdate(new Date(r.lastSync).toISOString().slice(0,10))+' '+t7clock(new Date(r.lastSync))+')':'لسه ما فتحش التطبيق')+'</p>';
 if(!S){if(!R7.feed&&!R7.loading){R7.busy=false;r7pull()}
  return h+'<p class=over>مفيش بيانات محفوظة للمندوب ده على السحابة لسه. أول ما يفتح التطبيق ويحفظ أي حاجة هتظهر هنا.</p><p class=hint>لو المندوب سجل حاجات بالفعل، اضغط "تحديث" فوق.</p>'}
 const vs=t7visits(S),vt=vs.filter(v=>t7day(v)===T0),vloc=vs.filter(v=>v.lat);
 const mInv=(S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0);
 const mPay=(S.payments||[]).filter(p=>String(p.date).slice(0,7)===m0);
 const seen=S._seen||null,last=t7loc(S,vs);
 h+='<div class=cards><div class=card><span>زيارات النهاردة</span><b>'+vt.length+'</b></div><div class=card><span>زيارات الشهر</span><b>'+vs.filter(v=>String(t7day(v)).slice(0,7)===m0).length+'</b></div><div class=card><span>العملاء</span><b>'+((S.accounts||[]).length)+'</b></div><div class=card><span>فواتير الشهر</span><b>'+mInv.length+'</b></div><div class=card><span>مبيعات الشهر</span><b>'+n(mInv.reduce((a,v)=>a+t7num(v.total),0))+'</b></div><div class=card><span>تحصيل الشهر</span><b>'+n(mPay.reduce((a,p)=>a+t7num(p.amount),0))+'</b></div></div>';
 h+='<div class=panel><b>آخر موقع</b><br>'+(last?('📍 '+t7ago(last.at)+(last.seen?' - آخر مرة فتح البرنامج':' - موقع آخر زيارة')+'<br><a class="add sm lnk" href="'+mapUrl(last.lat,last.lng)+'" target=_blank rel=noopener>افتح على الخريطة</a> <span class=hint>'+last.lat.toFixed(5)+', '+last.lng.toFixed(5)+'</span>'):'<span class=hint>مفيش موقع مسجل. المندوب لازم يسمح بالموقع وهو بيسجل زيارة.</span>')+'</div>';
 h+=t7mapHtml();
 h+='<h3>الزيارات ('+vs.length+')</h3>'+(vs.slice(0,40).map(v=>t7vrow(r,v,S,0)).join('')||'<p class=hint>مفيش زيارات لسه</p>');
 const accs=(S.accounts||[]).slice().sort((a,b)=>b.id-a.id).slice(0,60);
 h+='<h3>عملاء المندوب ('+((S.accounts||[]).length)+')</h3>'+(accs.map(a=>{const bal=(S.invoices||[]).filter(v=>v.account_id==a.id).reduce((x,v)=>x+t7num(v.total),0)-t7pay(S,a.id);
  return '<div class="invrow vcard"><span class=no>🏥</span><span class=m><b>'+esc(a.name)+'</b> <small>'+esc(TY[a.type]||a.type||'')+' '+esc(a.city||'')+'</small>'+(a.phone?'<br><small dir=ltr>'+esc(a.phone)+'</small>':'')+(bal>0?'<br><small class=over>عليه '+n(bal)+' جنيه</small>':'')+'</span></div>'}).join('')||'<p class=hint>مفيش عملاء</p>');
 const invs=(S.invoices||[]).slice().sort((a,b)=>b.id-a.id).slice(0,20);
 h+='<h3>آخر الفواتير</h3>'+(invs.map(v=>'<div class=invrow><span class=no>'+esc(v.number)+'</span><span class=m>'+esc(t7acc(S,v.account_id).name||'-')+'<br><small>'+t7when(v)+'</small></span><b>'+n(v.total)+'</b></div>').join('')||'<p class=hint>مفيش فواتير</p>');
 const pays=(S.payments||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,15);
 h+='<h3>آخر التحصيل</h3>'+(pays.map(p=>'<div class=invrow><span class=no>💰</span><span class=m>'+esc(t7acc(S,p.account_id).name||'-')+'<br><small>'+fdate(p.date)+(p.note?' - '+esc(p.note):'')+'</small></span><b>'+n(p.amount)+'</b></div>').join('')||'<p class=hint>مفيش تحصيل</p>');
 setTimeout(()=>t7map(vloc.map(v=>Object.assign({},v,{_acc:t7acc(S,v.account_id)})),last),80);
 return h}

const _render7=window.render;
window.render=async function(){
 if(cur.indexOf('rep:')===0){const u=cur.slice(4);V[cur]=()=>repPage(u)}
 await _render7()};

/* ---------- r5: "عرض البيانات" goes to the new rep page ---------- */
window.t5view=(uid,name)=>{R7.names[uid]=name||'';go('rep:'+uid)};

/* ---------- rep side: last-seen ping (only if location already allowed) ---------- */
function t7seen(){try{if(!(window.isRep&&isRep()))return;if(!navigator.geolocation)return;
 const grab=()=>gpsGet().then(g=>{const s=store(),p=s._seen||{};
  if(p.at&&(Date.now()-new Date(p.at).getTime())<5*60000)return;
  s._seen={lat:g.lat,lng:g.lng,acc:g.acc,at:new Date().toISOString()};save(s)}).catch(()=>{});
 if(navigator.permissions&&navigator.permissions.query)navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted')grab()}).catch(grab);
 else grab()}catch(e){}}
setTimeout(t7seen,4000);
