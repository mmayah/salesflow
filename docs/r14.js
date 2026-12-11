/* SalesFlow round 14: مكتب المناديب.
   1) حضور حي: كل مستخدم بيكتب "نبض" على السحابة (users/{uid}/state/presence) كل دقيقة وهو فاتح البرنامج.
      الأدمن بيقرا نبض كل مندوب ويطلع حالته: شغال (نبض أقل من ٥ دقايق) / فاضي (٥-٢٠ دقيقة) /
      خلص (المندوب دوس "خلصت النهاردة") / مقفل. مفيش تتبع في الخلفية: الحالة بتبان والمندوب فاتح البرنامج بس.
   2) شريط "اللي بيحصل دلوقتي": أحدث الزيارات والفواتير والتحصيلات والمرتجعات من بيانات كل مندوب.
   3) مهام: الأدمن يبعت مهمة لمندوب أو لمجموعة (users/{uid}/state/task)، والمندوب يشوفها فوق شاشته ويعلّم "تم".
   كله إضافي: مفيش تغيير في شكل بيانات العملاء والفواتير، ومفيش حاجة قديمة بتتمس. */
(function(){
 const R14={feed:null,presence:{},tasks:{},acks:{},err:'',busy:false,at:0,sub:false,timer:null,
  sel:{},sending:false,mode:'open',myTasks:[],myAcks:{},wsub:null};
 const esc14=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const repMode14=()=>!!(window.isRep&&isRep());
 const pad14=x=>String(x).padStart(2,'0');
 const day14=()=>{const d=new Date();return d.getFullYear()+'-'+pad14(d.getMonth()+1)+'-'+pad14(d.getDate())};
 const who14=()=>{try{return JSON.parse(localStorage.getItem('sf.who')||'null')}catch(e){return null}};
 const num14=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:0});
 function ago14(ms){if(!ms)return 'لسه';const m=Math.round((Date.now()-ms)/60000);
  if(m<1)return 'دلوقتي';if(m<60)return m===1?'من دقيقة':m===2?'من دقيقتين':'من '+m+' دقايق';
  const h=Math.round(m/60);if(h<24)return h===1?'من ساعة':h===2?'من ساعتين':'من '+h+' ساعات';
  const d=Math.round(h/24);return d===1?'من يوم':d===2?'من يومين':'من '+d+' أيام'}
 const st=document.createElement('style');
 st.textContent='.ofc{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:10px;margin:10px 0}'+
  '.ofc h3{margin:0 0 8px;font-size:15px}'+
  '.r14row{display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid #eef1f7}'+
  '.r14row:last-child{border-bottom:0}'+
  '.r14av{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#fff;flex:0 0 40px;background:#14213d}'+
  '.r14av.on{background:#0f9d58}.r14av.idle{background:#e8a33d}.r14av.done{background:#6c7a99}.r14av.off{background:#a8b0c2}'+
  '.r14g{flex:1;min-width:0}.r14g b{font-size:14px}.r14g small{color:#5a6478;display:block;font-size:11.5px;line-height:1.5}'+
  '.pill{display:inline-block;font-size:11px;font-weight:700;border-radius:20px;padding:2px 8px;margin-inline-start:6px;vertical-align:middle}'+
  '.pill.on{background:#e3f6ea;color:#0f7a44}.pill.idle{background:#fdf1dc;color:#a3651a}.pill.done{background:#eceff6;color:#4a5570}.pill.off{background:#f2f3f6;color:#77809a}'+
  '.feedit{display:flex;gap:8px;padding:8px 2px;border-bottom:1px solid #eef1f7;font-size:13px}.feedit:last-child{border-bottom:0}'+
  '.feedit .ic{flex:0 0 22px;font-size:15px}.feedit .tx{flex:1;min-width:0}.feedit .tx small{color:#5a6478;font-size:11.5px}'+
  '.r14chip{border:1px solid #cfd6e6;background:#fff;color:#14213d;border-radius:20px;padding:6px 12px;font-size:13px;margin:0 0 6px 6px;font-family:inherit}'+
  '.r14chip.on{background:#14213d;color:#fff;border-color:#14213d}'+
  '.r14tbtn{background:#0f9d58;color:#fff;border:0;border-radius:10px;padding:12px;width:100%;font-size:15px;font-weight:700;font-family:inherit;margin-top:6px}'+
  '.r14task{background:#fff8e6;border:1px solid #f0d18a;border-radius:12px;padding:10px;margin:10px 0}'+
  '.r14task b{color:#7a5312}.r14task .t{font-size:14px;margin:6px 0}'+
  '.r14done{background:#0f9d58;color:#fff;border:0;border-radius:8px;padding:8px 12px;font-size:13px;font-weight:700;font-family:inherit}'+
  '.r14big{display:block;width:100%;padding:13px;font-size:16px;font-weight:700;border-radius:10px;margin:8px 0;border:0;font-family:inherit;background:#14213d;color:#fff}'+
  '.r14muted{color:#5a6478;font-size:12px}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined'){tabs.office='مكتب المناديب';tabs.voice='🎙 بالكلام'}
 try{if(typeof REPHIDE!=='undefined')REPHIDE.office=1}catch(e){}
 try{if(typeof REPTABBLOCK!=='undefined')REPTABBLOCK.office=1}catch(e){}

 /* ================= 1) الحضور (نبض) ================= */
 function beat(mode){
  if(!window.cloudPresenceBeat)return;
  if(!window.cloudSignedIn||!cloudSignedIn())return;
  const w=who14()||{};const m=mode||R14.mode;R14.mode=m;
  try{cloudPresenceBeat(w.name||'',m)}catch(e){}
 }
 window.t14doneDay=()=>{const m=R14.mode==='done'?'open':'done';beat(m);try{render()}catch(e){}};
 function beatLoop(){
  beat();setInterval(()=>{if(document.visibilityState==='visible')beat()},60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')beat()});
 }
 setTimeout(beatLoop,3000);

 /* ================= 2) قراءة بيانات المكتب ================= */
 const repState=uid=>R14.feed&&R14.feed.data?R14.feed.data[uid]:null;
 function feedItems(){
  const out=[],reps=(R14.feed&&R14.feed.reps)||[];
  for(const r of reps){
   const S=repState(r.uid);if(!S)continue;
   const acc=id=>(S.accounts||[]).find(a=>a.id==id)||{};
   const nm=String(r.name||'مندوب');
   const push=(ts,ic,tx,kind)=>{if(ts&&!isNaN(ts))out.push({ts,ic,tx,kind,rep:nm})};
   for(const v of (S.invoices||[])){const ts=v.at?new Date(v.at).getTime():new Date(String(v.date)+'T12:00:00').getTime();
    push(ts,'🧾','فاتورة #'+esc14(v.number||'')+' لـ '+esc14(acc(v.account_id).name||'')+' — '+num14(v.total)+' جنيه','invoice')}
   for(const v of (S.visits||[])){const ts=v.at?new Date(v.at).getTime():new Date(String(v.date)+'T12:00:00').getTime();
    const p=(typeof PURP!=='undefined'&&PURP[v.purpose])||'زيارة';
    push(ts,'🚶',p+' — '+esc14(acc(v.account_id).name||'')+(v.note?' ('+esc14(String(v.note).slice(0,60))+')':''),'visit')}
   for(const p of (S.payments||[])){const ts=p.at?new Date(p.at).getTime():new Date(String(p.date)+'T12:00:00').getTime();
    push(ts,'💵','تحصيل '+num14(p.amount)+' جنيه من '+esc14(acc(p.account_id).name||''),'pay')}
   for(const x of (S.returns||[])){const ts=x.at?new Date(x.at).getTime():new Date(String(x.date)+'T12:00:00').getTime();
    push(ts,'↩️','مرتجع '+num14(x.amount)+' جنيه — '+esc14(acc(x.account_id).name||''),'ret')}
  }
  return out.sort((a,b)=>b.ts-a.ts).slice(0,40);
 }
 async function t14pull(){
  if(R14.busy||!window.cloudTeamFeed)return;if(R14.at&&Date.now()-R14.at<1200)return;
  R14.at=Date.now();R14.busy=true;R14.err='';
  try{
   const f=await cloudTeamFeed();R14.feed=f;
   const uids=((f&&f.reps)||[]).map(r=>r.uid);
   if(uids.length&&window.cloudOfficeRead){const o=await cloudOfficeRead(uids);
    R14.presence=o.presence||{};R14.tasks=o.tasks||{};R14.acks=o.acks||{}}
   if(!R14.sub){R14.sub=true;try{if(window.cloudTeamWatch)cloudTeamWatch(t14note)}catch(e){}}
  }catch(e){R14.err='مش قادر أقرا بيانات المناديب من السحابة. اتأكد من الإنترنت.'}
  R14.busy=false;try{if(cur==='office'||cur==='custody'||cur==='week')render()}catch(e){}
 }
 function t14note(ev){if(!ev)return;clearTimeout(R14.timer);
  R14.timer=setTimeout(()=>{if(cur==='office'||cur==='custody'||cur==='week'){R14.at=0;t14pull()}},1500)}
 window.r14refresh=()=>{R14.at=0;R14.busy=false;return t14pull()};
 setInterval(()=>{if((cur!=='office'&&cur!=='custody'&&cur!=='week')||document.visibilityState!=='visible')return;
  if(!window.cloudOfficeRead)return;
  const uids=((R14.feed&&R14.feed.reps)||[]).map(r=>r.uid);if(!uids.length)return;
  cloudOfficeRead(uids).then(o=>{R14.presence=o.presence||{};R14.tasks=o.tasks||{};R14.acks=o.acks||{};
   try{if(cur==='office')render()}catch(e){}}).catch(()=>{})},30000);

 /* حالة المندوب من نبضه */
 function statusOf(uid){
  const p=R14.presence[uid];
  if(!p||!p.ms)return{key:'off',label:'مش متصل',cls:'off',ago:'',none:1};
  const age=Date.now()-p.ms,today=day14();
  if(p.mode==='done'&&p.day===today)return{key:'done',label:'خلص النهاردة',cls:'done',ago:ago14(p.ms)};
  if(p.day&&p.day!==today)return{key:'off',label:'مقفل',cls:'off',ago:ago14(p.ms)};
  if(age<5*60000)return{key:'on',label:'شغال',cls:'on',ago:ago14(p.ms)};
  if(age<20*60000)return{key:'idle',label:'فاضي',cls:'idle',ago:ago14(p.ms)};
  return{key:'off',label:'مقفل',cls:'off',ago:ago14(p.ms)};
 }
 function todayStats(S){
  const T=day14(),m0=T.slice(0,7);if(!S)return{inv:0,pay:0,vis:0,sales:0,coll:0};
  const inv=(S.invoices||[]).filter(v=>String(v.date)===T);
  const pay=(S.payments||[]).filter(v=>String(v.date)===T);
  const vis=(S.visits||[]).filter(v=>String(v.date)===T);
  return{inv:inv.length,pay:pay.length,vis:vis.length,
   sales:inv.reduce((a,v)=>a+(Number(v.total)||0),0),coll:pay.reduce((a,v)=>a+(Number(v.amount)||0),0)};
 }
 function lastAct(uid){const S=repState(uid);if(!S)return null;
  const items=feedItems().filter(x=>x.rep===String((((R14.feed.reps||[]).find(r=>r.uid===uid))||{}).name||''));
  return items[0]||null}

 /* exports for round 16 (custody) */
 window.r14reps=()=>((R14.feed&&R14.feed.reps)||[]);
 window.r14status=uid=>statusOf(uid);
 window.r14loc=uid=>lastLoc(uid);
 window.r14state=uid=>repState(uid);
 window.r14pull=t14pull;
 window.r14ago=ago14;
 window.r14day=day14;
 window.r14num=num14;

 /* ================= 3) صفحة مكتب المناديب ================= */
 window.t14sel=uid=>{R14.sel[uid]?delete R14.sel[uid]:R14.sel[uid]=1;try{render()}catch(e){}};
 window.t14selAll=()=>{const reps=(R14.feed&&R14.feed.reps)||[];
  const all=reps.length&&reps.every(r=>R14.sel[r.uid]);
  R14.sel={};if(!all)reps.forEach(r=>R14.sel[r.uid]=1);try{render()}catch(e){}};
 window.t14send=async()=>{
  const ta=document.getElementById('t14txt');const txt=ta?ta.value:'';
  const uids=Object.keys(R14.sel);
  if(!uids.length){alert('اختار مندوب أو أكتر الأول');return}
  if(!txt.trim()){alert('اكتب المهمة');return}
  if(R14.sending)return;R14.sending=true;
  try{await cloudTaskSend(uids,txt.trim());
   if(ta)ta.value='';R14.sel={};R14.at=0;
   alert('✅ اتبعتت لـ '+uids.length+' مندوب');
   await t14pull();
  }catch(e){alert('المهمة ما اتبعتتش: '+(e&&e.message?e.message:e))}
  R14.sending=false;try{render()}catch(e){}
 };
 function lastLoc(uid){
  const S=repState(uid);if(!S)return null;
  const seen=S._seen&&S._seen.lat?{lat:S._seen.lat,lng:S._seen.lng,at:new Date(S._seen.at||0).getTime(),seen:1}:null;
  const vs=(S.visits||[]).filter(v=>v.lat);
  const v=vs.length?vs[vs.length-1]:null;
  const vis=v?{lat:v.lat,lng:v.lng,at:v.at?new Date(v.at).getTime():new Date(String(v.date)+'T12:00:00').getTime(),seen:0}:null;
  if(seen&&vis)return seen.at>=vis.at?seen:vis;
  return seen||vis;
 }
 function openTasks(uid){const t=R14.tasks[uid]||[],a=R14.acks[uid]||{};
  return t.filter(x=>!a[x.id])}
 V.office=function(){
  if(repMode14())return '<p class=hint>الصفحة دي للأدمن.</p>';
  if(!R14.feed&&!R14.busy&&!R14.err){t14pull()}
  const reps=(R14.feed&&R14.feed.reps)||[];
  const feed=feedItems();
  if(R14.err)return '<h3>مكتب المناديب</h3><div class=panel><p class=over>'+esc14(R14.err)+'</p><button class=add onclick="r14refresh()">جرّب تاني</button></div>';
  if(!reps.length)return '<h3>مكتب المناديب</h3><div class=panel><p class=hint>'+(R14.feed?'مفيش مناديب متسجلين لسه. اعمل حساباتهم من الإعدادات ← حسابات المناديب.':'جاري التحميل...')+'</p></div>';
  const on=reps.filter(r=>statusOf(r.uid).key==='on').length;
  const done=reps.filter(r=>statusOf(r.uid).key==='done').length;
  const openT=reps.reduce((a,r)=>a+openTasks(r.uid).length,0);
  let h='<h3>مكتب المناديب</h3>';
  h+='<div class=cards><div class=card>شغالين دلوقتي<b>'+on+'</b><small class=r14muted>من '+reps.length+' مندوب</small></div>'+
     '<div class=card>خلصوا النهاردة<b>'+done+'</b></div>'+
     '<div class=card>مهام لسه بتتعمل<b class="'+(openT?'over':'')+'">'+openT+'</b></div></div>';
  h+='<p class=r14muted>الحالة بتتحدّث والمندوب فاتح البرنامج على تليفونه. لو قفل البرنامج بتبقى "مقفل" — مفيش تتبع في الخلفية.</p>';
  h+='<div class=ofc><h3>المناديب</h3>';
  h+=reps.map(r=>{const s=statusOf(r.uid),S=repState(r.uid),ts=todayStats(S),la=lastAct(r.uid);
   const ini=String(r.name||'م').trim().charAt(0);
   return '<div class=r14row><div class="r14av '+s.cls+'">'+esc14(ini)+'</div><div class=r14g>'+
    '<b>'+esc14(r.name||'مندوب')+'</b><span class="pill '+s.cls+'">'+s.label+'</span>'+
    (r.disabled?'<span class="pill off">موقوف</span>':'')+
    '<small>'+(S?('النهاردة: '+ts.vis+' زيارة · '+ts.inv+' فاتورة · '+num14(ts.coll)+' جنيه تحصيل'):'لسه ما فتحش التطبيق')+'</small>'+
    '<small>'+(la?('آخر حركة: '+esc14(la.tx)+' — '+ago14(la.ts)):(s.ago?'آخر نبض '+s.ago:'مفيش نشاط مسجل'))+'</small>'+
    '<small>'+openTasks(r.uid).length+' مهمة مفتوحة</small>'+
    (function(){const L=lastLoc(r.uid);if(!L)return '';
      return '<small>📍 <a href="https://www.google.com/maps?q='+L.lat+','+L.lng+'" target=_blank rel=noopener>آخر موقع على الخريطة</a> · '+ago14(L.at)+(L.seen?' (آخر مرة فتح البرنامج)':' (آخر زيارة)')+'</small>'})()+
    '</div></div>'}).join('');
  h+='</div>';
  h+='<div class=ofc><h3>ابعت مهمة</h3><div>';
  h+='<button class="r14chip" onclick="t14selAll()">كل المناديب</button>';
  h+=reps.map(r=>'<button class="r14chip '+(R14.sel[r.uid]?'on':'')+'" onclick="t14sel(\''+r.uid+'\')">'+esc14(r.name||'مندوب')+'</button>').join('');
  h+='</div><textarea id=t14txt rows=2 placeholder="مثال: عدّي على مستشفى النحاس النهاردة وحصّل الشيك" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cfd6e6;border-radius:10px;font-family:inherit;font-size:14px;margin-top:6px"></textarea>';
  h+='<button class=r14tbtn onclick="t14send()">إرسال المهمة</button></div>';
  h+='<div class=ofc><h3>آخر المهام</h3>';
  const all=[];
  for(const r of reps){for(const t of (R14.tasks[r.uid]||[])){const a=R14.acks[r.uid]||{};
   all.push({t,done:!!a[t.id],rep:r.name||'مندوب',ackAt:a[t.id]})}}
  all.sort((x,y)=>(y.t.at||0)-(x.t.at||0));
  h+=all.slice(0,12).map(x=>'<div class=feedit><span class=ic>'+(x.done?'✅':'⏳')+'</span><span class=tx>'+esc14(x.t.text)+
   '<small>'+esc14(x.rep)+' · '+ago14(x.t.at)+(x.done?' · اتعملت '+ago14(x.ackAt):'')+'</small></span></div>').join('')||'<p class=hint>مفيش مهام لسه</p>';
  h+='</div>';
  h+='<div class=ofc><h3>اللي بيحصل دلوقتي</h3>';
  h+=feed.slice(0,25).map(x=>'<div class=feedit><span class=ic>'+x.ic+'</span><span class=tx>'+x.tx+'<small>'+esc14(x.rep)+' · '+ago14(x.ts)+'</small></span></div>').join('')||'<p class=hint>مفيش حركة النهاردة لسه</p>';
  h+='</div>';
  h+='<p><button class=add onclick="r14refresh()">🔄 تحديث</button></p>';
  return h;
 };

 /* ================= 4) المهام على شاشة المندوب ================= */
 function myOpenTasks(){const a=R14.myAcks||{};return (R14.myTasks||[]).filter(t=>!a[t.id])}
 function taskBanner(){
  const open=myOpenTasks();const s=statusOfMy();
  let h='';
  if(open.length)h+='<div class=r14task><b>📌 مهمة من الإدارة</b>'+
   open.slice(0,3).map(t=>'<div class=t>'+esc14(t.text)+' <small class=r14muted>· '+ago14(t.at)+'</small></div>'+
    '<button class=r14done onclick="t14ack(\''+t.id+'\')">تم ✅</button>').join('<hr style="border:0;border-top:1px solid #f0d18a;margin:8px 0">')+'</div>';
  h+='<p class=r14muted style="text-align:center;margin:6px 0 0">'+(R14.mode==='done'?'✅ مسجل إنك خلصت النهاردة':'')+'</p>';
  return h;
 }
 function statusOfMy(){return{mode:R14.mode}}
 window.t14ack=async id=>{
  if(!window.cloudTaskAck)return;
  try{await cloudTaskAck([id]);R14.myAcks=R14.myAcks||{};R14.myAcks[id]=Date.now();
   try{render()}catch(e){}}catch(e){alert('مش قادر أسجل إنها اتعملت: '+(e&&e.message?e.message:e))}
 };
 function initRepSide(){
  if(R14.wsub)return;
  if(!window.cloudSignedIn||!cloudSignedIn())return;
  if(!repMode14()){R14.wsub=1;return}
  R14.wsub=1;
  if(window.cloudTaskWatch){try{cloudTaskWatch(items=>{R14.myTasks=items||[];try{if(cur==='dash'&&cloudSignedIn())render()}catch(e){}})}catch(e){}}
  if(window.cloudTaskAckRead){cloudTaskAckRead().then(a=>{R14.myAcks=a||{};try{if(cloudSignedIn())render()}catch(e){}}).catch(()=>{})}
 }
 let r14tries=0;
 function tryInitRepSide(){if(R14.wsub)return;
  if(!window.cloudSignedIn||!cloudSignedIn()){if(r14tries++<30)setTimeout(tryInitRepSide,5000);return}
  initRepSide()}
 setTimeout(tryInitRepSide,3000);

 /* ================= 5) وصل الصفحات بالقوايم ================= */
 if(typeof V!=='undefined'&&V.dash){const _d14=V.dash;V.dash=async function(){
  const h=await _d14();
  if(repMode14()){
   let o=h;
   o=o.replace('🧾 فاتورة جديدة</button>','🧾 فاتورة جديدة</button>'+
     '<button class="add t13big" style="background:#0f9d58" onclick="go(\'voice\')">🎙 اتكلم وأنا أسجل</button>'+
     '<button class="add t13big" style="background:'+(R14.mode==='done'?'#c62828':'#6c7a99')+'" onclick="t14doneDay()">'+
     (R14.mode==='done'?'✅ خلصت النهاردة (اضغط للتراجع)':'🏁 خلصت شغل النهاردة')+'</button>');
   return taskBanner()+o;
  }
  return '<p><button class=add onclick="go(\'office\')">🏢 مكتب المناديب — شوف المناديب دلوقتي</button></p>'+h;
 }};
 const _nav14=window.nav;
 window.nav=function(){try{_nav14()}catch(e){}
  if(repMode14())return;
  const ng=document.querySelector('#nav .ng');
  if(ng&&!ng.querySelector('.ofcbtn'))ng.insertAdjacentHTML('afterbegin','<button class="ofcbtn '+(cur==='office'?'on':'')+'" onclick="go(\'office\')">🏢 المكتب</button>');};
})();
