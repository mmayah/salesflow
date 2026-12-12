/* SalesFlow round 21: «عهدتي» — المندوب يشوف عهدته بنفسه.
   العهدة بتتحسب في نسخة المكتب بس (r16) من بيانات المندوب + حركات العهدة اللي المكتب بيسجلها.
   المكتب بيبعت «صورة» من العهدة على السحابة في مستند صغير للمندوب: users/{uid}/state/custody
   والمندوب بيقراها على شاشته (قراءة بس، مفيش أي كتابة في بياناته).
   ولو عايز يسلّم النقدية بيبعت طلب للمكتب في مستنده هو: users/{uid}/state/custodyreq
   والمكتب بيشوف الطلب في صفحة العهدة ويسجّل الاستلام بضغطة.
   مفيش أي تغيير في شكل بيانات العملاء أو الفواتير أو المخزون. */
(function(){
 const R21={snap:null,reqs:{},req:null,loaded:false,busy:false,err:'',wsub:null,tries:0};
 const esc21=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const repMode21=()=>!!(window.isRep&&isRep());
 const num21=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:2});
 const CKEY='sf.custody',RKEY='sf.custodyreq';
 const st=document.createElement('style');
 st.textContent='.c21{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:12px;margin:10px 0}'+
  '.c21 h3{margin:0 0 6px;font-size:16px}'+
  '.c21cash{background:linear-gradient(135deg,#14213d,#24365e);color:#fff;border-radius:12px;padding:14px;margin:10px 0}'+
  '.c21cash b{display:block;font-size:30px;line-height:1.15;margin:2px 0}'+
  '.c21cash small{opacity:.85;font-size:12px}'+
  '.c21cash.warn{background:linear-gradient(135deg,#8a1c14,#c62828)}'+
  '.c21row{display:flex;gap:8px;align-items:center;padding:8px 2px;border-bottom:1px solid #eef1f7;font-size:13.5px}'+
  '.c21row:last-child{border-bottom:0}.c21row .g{flex:1;min-width:0}.c21row .q{font-weight:800;font-variant-numeric:tabular-nums}'+
  '.c21row small{display:block;color:#5a6478;font-size:11.5px}'+
  '.c21neg{color:#c62828}'+
  '.c21b{background:#14213d;color:#fff;border:0;border-radius:9px;padding:9px 12px;font-size:13px;font-family:inherit;margin:2px 4px 2px 0}'+
  '.c21b.g{background:#0f9d58}.c21b.o{background:#6c7a99}.c21b.r{background:#c62828}'+
  '.c21chip{border:1px solid #cfd6e6;background:#fff;color:#14213d;border-radius:20px;padding:6px 11px;font-size:12.5px;margin:0 0 6px 6px;font-family:inherit}'+
  '.c21note{background:#f7f9fc;border:1px solid #e3e9f4;border-radius:10px;padding:9px 11px;color:#3c465c;font-size:12.5px;line-height:1.7;margin:8px 0}'+
  '.c21req{background:#fff8e6;border:1px solid #f0d18a;border-radius:10px;padding:9px 11px;margin:8px 0;font-size:13px}'+
  '.c21dash{display:flex;gap:10px;align-items:center;background:#14213d;color:#fff;border-radius:12px;padding:11px 12px;margin:10px 0;cursor:pointer}'+
  '.c21dash .t{flex:1;min-width:0}.c21dash b{font-size:17px;display:block}.c21dash small{opacity:.85;font-size:11.5px}'+
  '.c21dash .go{background:#fca311;color:#14213d;border-radius:9px;padding:8px 11px;font-size:12.5px;font-weight:800}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined')tabs.mycust='🧰 عهدتي';

 function ago21(ms){if(!ms)return 'لسه';const m=Math.round((Date.now()-ms)/60000);
  if(m<1)return 'دلوقتي';if(m<60)return m===1?'من دقيقة':m===2?'من دقيقتين':'من '+m+' دقيقة';
  const h=Math.round(m/60);if(h<24)return h===1?'من ساعة':h===2?'من ساعتين':'من '+h+' ساعات';
  const d=Math.round(h/24);return d===1?'من يوم':d===2?'من يومين':'من '+d+' يوم'}

 /* ---------- تخزين محلي للعرض السريع (يشتغل أوفلاين) ---------- */
 function cached(){try{return JSON.parse(localStorage.getItem(CKEY)||'null')}catch(e){return null}}
 function setSnap(s){R21.snap=s||null;R21.loaded=true;try{if(s)localStorage.setItem(CKEY,JSON.stringify(s))}catch(e){}}
 function reqCached(){try{return JSON.parse(localStorage.getItem(RKEY)||'null')}catch(e){return null}}
 R21.snap=cached();R21.req=reqCached();

 /* ---------- جانب المندوب: قراءة العهدة ---------- */
 function initRep(){
  if(R21.wsub)return;R21.wsub=1;
  if(!window.cloudCustodyWatch)return;
  try{cloudCustodyWatch(s=>{if(s){
    const prev=R21.req;
    setSnap(s);
    /* الطلب بيتشال لما المكتب يسجّل الاستلام فعلًا (النقدية تقل عن المبلغ المطلوب) */
    if(prev&&Number(s.at||0)>=Number(prev.at||0)&&Number(s.cash||0)<Number(prev.amount||0)-0.5){
     R21.req=null;try{localStorage.removeItem(RKEY)}catch(e){}
    }
   }
    try{if(cloudSignedIn())render()}catch(e){}})}catch(e){}
 }
 function tryInit(){if(!window.cloudSignedIn||!cloudSignedIn()){if(R21.tries++<40)setTimeout(tryInit,5000);return}
  if(repMode21())initRep()}
 setTimeout(tryInit,4000);

 /* ---------- طلب تسليم نقدية من المندوب ---------- */
 window.t21ask=async()=>{
  const s=R21.snap||{};
  const cash=Number(s.cash||0);
  const v=prompt('المبلغ اللي عايز تسلّمه للمكتب:',cash>0?String(Math.round(cash)):'');
  if(v==null)return;const amt=Number(v);
  if(!amt||amt<=0)return alert('اكتب مبلغ صحيح');
  if(!window.cloudCustodyReq)return alert('محتاج إنترنت عشان الطلب يوصل للمكتب');
  try{
   await cloudCustodyReq({amount:amt,note:'طلب تسليم نقدية من المندوب',day:iso(new Date())});
   R21.req={amount:amt,at:Date.now()};try{localStorage.setItem(RKEY,JSON.stringify(R21.req))}catch(e){}
   alert('✅ الطلب اتبعت للمكتب. سلّم الفلوس ولما المكتب يسجل الاستلام الرقم هنا هيتحدّث لوحده.');
   render();
  }catch(e){alert('الطلب ما اتبعتش: '+(e&&e.message?e.message:e))}
 };

 /* ---------- الشاشة ---------- */
 function mycustPage(){
  const s=R21.snap;
  let h='<h3>🧰 عهدتي</h3>';
  if(!s){
   h+='<div class=c21><p class=hint>لسه المكتب ما بعتش عهدتك على البرنامج. '+
    'اطلب من المدير يفتح «عهدة المناديب» ويضغط «ابعت للمناديب» — وبعدها الأرقام هتظهر هنا لوحدها.</p>'+
    '<button class="c21b" onclick="t21reload()">🔄 جرّب تحديث</button></div>';
   return h;
  }
  const cash=Number(s.cash||0),lim=Number(s.lim||3),days=Number(s.days||0);
  const late=cash>0.5&&days>lim;
  h+='<div class="c21cash'+(late?' warn':'')+'">'+
   '<small>النقدية اللي معاك (لازم تسلمها للمكتب)</small>'+
   '<b>'+num21(Math.round(cash))+' <span style="font-size:16px">جنيه</span></b>'+
   '<small>'+(cash>0.5?('محصّل '+num21(Math.round(s.collected||0))+' − سلّمت '+num21(Math.round(s.handed||0))+(days?(' · أقدم نقدية من '+days+' يوم'):'')):'مفيش نقدية معاك')+'</small>'+
   '</div>';
  if(late)h+='<div class=c21req>⏰ النقدية معاك من '+days+' يوم والمكتب بيسجّل تنبيه بعد '+lim+' أيام. سلّمها في أقرب وقت.</div>';
  if(R21.req)h+='<div class=c21req>📨 بعت طلب تسليم '+num21(Math.round(R21.req.amount))+' جنيه '+ago21(R21.req.at)+'. مستني المكتب يسجّل الاستلام.</div>';
  const lines=(s.lines||[]).filter(l=>Math.abs(Number(l.qty))>0.001);
  h+='<div class=c21><h3>البضاعة اللي في عهدتك</h3>';
  if(lines.length){
   h+=lines.map(l=>{const q=Number(l.qty)||0;return '<div class=c21row><span class=g>'+esc21(l.name)+
     (q<0?'<small class=c21neg>بعت أكتر من اللي اتحمّل لك — المكتب هيسجّل التحميل الناقص</small>':'')+
     '</span><span class="q'+(q<0?' c21neg':'')+'">'+num21(q)+'</span></div>'}).join('');
   const tot=lines.reduce((a,l)=>a+(Number(l.qty)>0?Number(l.qty):0),0);
   h+='<div class=c21row><span class=g><b>الإجمالي</b></span><span class=q>'+num21(tot)+'</span></div>';
  }else h+='<p class=hint>مفيش بضاعة مسجلة في عهدتك.</p>';
  h+='</div>';
  h+='<p><button class="c21b g" onclick="t21ask()">💵 عايز أسلّم نقدية</button>'+
     '<button class="c21b o" onclick="t21reload()">🔄 تحديث</button></p>';
  h+='<div class=c21note>الأرقام دي من مكتب الإدارة (بتتحدّث لوحدها أول ما المكتب يسجّل حركة عهدة). '+
   'آخر تحديث: '+ago21(s.at)+(s.by?' — '+esc21(s.by):'')+'. لو في فرق بينها وبين اللي معاك، كلّم المكتب قبل ما تسلّم.</div>';
  return h;
 }
 window.t21reload=async()=>{
  if(!window.cloudCustodyRead)return alert('محتاج إنترنت');
  try{const s=await cloudCustodyRead();if(s){setSnap(s);alert('✅ اتحدّثت')}else alert('المكتب لسه ما بعتش عهدتك')}
  catch(e){alert('مش قادر أجيب العهدة: '+(e&&e.message?e.message:e))}
  render();
 };
 V.mycust=function(){
  if(!repMode21())return '<p class=hint>الصفحة دي للمندوب — بتبيّن للمندوب عهدته هو.</p>';
  return mycustPage();
 };

 /* ---------- كارت صغير على شاشة المندوب ---------- */
 function dashCard(){
  const s=R21.snap;if(!s)return '';
  const cash=Number(s.cash||0),n=(s.lines||[]).filter(l=>Math.abs(Number(l.qty))>0.001).length;
  const late=cash>0.5&&Number(s.days||0)>Number(s.lim||3);
  return '<div class=c21dash onclick="go(\'mycust\')">'+
   '<span class=t><b>'+num21(Math.round(cash))+' جنيه</b><small>عهدتك: نقدية'+(n?' · '+n+' صنف بضاعة':'')+(late?' · متأخرة':'')+'</small></span>'+
   '<span class=go>التفاصيل</span></div>';
 }

 /* ---------- جانب المكتب: إرسال العهدة للمناديب ---------- */
 function snapOf(uid){
  if(!window.r16calc)return null;
  let c;try{c=r16calc(uid)}catch(e){return null}
  const cfg=store().cfg||{};
  return {cash:+Number(c.cash||0).toFixed(2),collected:+Number(c.collected||0).toFixed(2),
   handed:+Number(c.handed||0).toFixed(2),days:Number(c.cashDays||0),oldest:c.oldest||null,
   lim:Number(cfg.custody_days||3),
   lines:(c.lines||[]).map(l=>({name:String(l.name||''),qty:+Number(l.qty||0).toFixed(2)})),
   at:Date.now()};
 }
 window.t21push=async uid=>{
  if(!window.cloudCustodyPush)return alert('محتاج إنترنت');
  const snap=snapOf(uid);if(!snap)return alert('مش قادر أحسب عهدته — جرّب تحديث الصفحة');
  try{await cloudCustodyPush([uid],snap);R21.sent=R21.sent||{};R21.sent[uid]=Date.now()}
  catch(e){alert('العهدة ما اتبعتتش: '+(e&&e.message?e.message:e))}
  try{render()}catch(e){}
 };
 window.t21pushAll=async()=>{
  const reps=(window.r14reps&&r14reps())||[];
  if(!reps.length)return alert('مفيش مناديب');
  if(!window.cloudCustodyPush)return alert('محتاج إنترنت');
  let ok=0,fail=0;
  for(const r of reps){const snap=snapOf(r.uid);if(!snap){fail++;continue}
   try{await cloudCustodyPush([r.uid],snap);ok++;R21.sent=R21.sent||{};R21.sent[r.uid]=Date.now()}catch(e){fail++}}
  alert('✅ العهدة اتبعتت لـ '+ok+' مندوب'+(fail?' — فشل '+fail:''));
  try{render()}catch(e){}
 };
 /* استلام نقدية بضغطة من طلب المندوب */
 window.t21accept=(uid,amt,name)=>{
  const v=Number(amt||0);if(!v||v<=0)return alert('المبلغ غلط');
  if(!confirm('تسجيل استلام '+num21(Math.round(v))+' جنيه من "'+(name||'مندوب')+'"؟'))return;
  if(!window.r16move)return alert('جرّب تحديث الصفحة');
  try{r16move({uid,kind:'cash_in',date:iso(new Date()),amount:v,note:'استلام نقدية (طلب المندوب)',at:new Date().toISOString()})}
  catch(e){return alert('ما اتسجلتش: '+(e&&e.message?e.message:e))}
  if(window.cloudCustodyReqClear)cloudCustodyReqClear(uid).then(()=>{delete R21.reqs[uid];t21push(uid)}).catch(()=>t21push(uid));
  else t21push(uid);
  try{render()}catch(e){}
 };
 function loadReqs(){
  if(!window.cloudCustodyReqRead)return;
  const reps=(window.r14reps&&r14reps())||[];if(!reps.length)return;
  R21.loaded=true;
  cloudCustodyReqRead(reps.map(r=>r.uid)).then(o=>{R21.reqs=o||{};setTimeout(()=>{try{render()}catch(e){}},50)}).catch(()=>{});
 }
 window.t21reqs=()=>{R21.loaded=false;loadReqs()};

 /* الأدمن: أزرار الإرسال + الطلبات جوه صفحة العهدة */
 if(typeof V!=='undefined'&&V.custody){const _cust21=V.custody;
  V.custody=function(){
   const h=_cust21();
   if(repMode21())return h;
   const reps=(window.r14reps&&r14reps())||[];
   if(!reps.length)return h;
   if(!R21.loaded)loadReqs();
   let t='<div class=c21><h3>ابعت العهدة على تليفون المندوب</h3>'+
    '<p class=hint>المندوب هيشوف نقديته والبضاعة اللي في عهدته على شاشته، ويقدر يبعتلك طلب تسليم نقدية. الأرقام بتتحسب من بياناته هنا — مفيش أي كتابة في نسخته.</p>'+
    '<button class="c21b g" onclick="t21pushAll()">📤 ابعت للكل</button>'+
    reps.map(r=>'<button class="c21chip" onclick="t21push(\''+r.uid+'\')">📤 '+esc21(r.name||'مندوب')+'</button>').join('');
   const reqs=reps.filter(r=>R21.reqs[r.uid]&&R21.reqs[r.uid].amount>0);
   if(reqs.length){
    t+='<h3 style="margin-top:12px">📨 طلبات تسليم نقدية</h3>'+
     reqs.map(r=>{const q=R21.reqs[r.uid];return '<div class=c21req><b>'+esc21(r.name||'مندوب')+'</b> عايز يسلّم '+num21(Math.round(q.amount))+' جنيه — '+ago21(q.at)+
      '<div style="margin-top:6px"><button class="c21b g" onclick="t21accept(\''+r.uid+'\','+Number(q.amount||0)+',this.dataset.n)" data-n="'+esc21(r.name||'').replace(/"/g,'')+'">✅ استلمت النقدية</button></div></div>'}).join('');
   }
   t+='</div>';
   return h.replace('<h3>عهدة المناديب</h3>','<h3>عهدة المناديب</h3>'+t);
  };
 }

 /* بعد أي حركة عهدة من المكتب: ابعت الصورة للمندوب لوحده */
 ['t16cash','t16load','t16ret'].forEach(k=>{const f=window[k];if(typeof f!=='function')return;
  window[k]=function(uid){const r=f.apply(this,arguments);try{setTimeout(()=>{if(window.cloudCustodyPush&&uid)t21push(uid)},400)}catch(e){}return r}});

 /* كارت العهدة على شاشة المندوب */
 if(typeof V!=='undefined'&&V.dash){const _d21=V.dash;
  V.dash=async function(){const h=await _d21();
   if(!repMode21())return h;
   return dashCard()+h;
  };
 }

 /* القائمة: المكتب يشيل تاب «عهدتي» (للمندوب بس)،
    والمندوب يشوف قايمة مسطحة بتاباته هو بدل أقسام المكتب (كانت بتظهرله أقسام الإدارة في القائمة). */
 const REPORD=['dash','mycust','voice','plan','invoices','payments','statement','accounts','visits','map','late','followups','sales','pipeline','returns','quote','stock','products','settings'];
 const _nav21=window.nav;
 window.nav=function(){
  try{_nav21()}catch(e){}
  try{
   if(!repMode21()){
    document.querySelectorAll('#nav button').forEach(b=>{if(String(b.textContent).indexOf('عهدتي')>=0)b.remove()});
    return;
   }
   if(!window._t13menu)return;
   const a=document.getElementById('nav');if(!a)return;
   const hid=(typeof REPHIDE!=='undefined')?REPHIDE:{};
   const keys=REPORD.filter(k=>tabs[k]!=null&&!hid[k]).concat(Object.keys(tabs).filter(k=>!hid[k]&&k!=='settings'&&REPORD.indexOf(k)<0));
   const top=a.querySelector('.ng');
   a.innerHTML=(top?top.outerHTML:'')+
    '<div class=ns style="flex-wrap:wrap;overflow:visible;gap:6px">'+
    keys.map(k=>'<button class="'+(k===cur?'on':'')+'" onclick="go(\''+k+'\')">'+tabs[k]+'</button>').join('')+'</div>';
  }catch(e){}
 };
})();
