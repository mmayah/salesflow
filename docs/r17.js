/* SalesFlow round 17: خطة اليوم للمندوب.
   بترتّب شغل النهاردة لوحده من بياناته: زيارات ميعادها جه، عملاء عليهم فلوس متأخرة،
   وعملاء بقالهم فترة ما اتزاروش. كل عميل بيظهر مع سبب وجوده في الخطة، ومجموعة في منطقته
   عشان يخلص منطقة واحدة في اليوم. الأزرار: خريطة، تسجيل زيارة، فاتورة، تحصيل، واتساب.
   كل الحسابات من بيانات المندوب نفسه — مفيش أي بيانات جديدة بتتكتب. */
(function(){
 const esc17=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const num17=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:0});
 const today17=()=>iso(new Date());
 const days=(a,b)=>Math.round((new Date(String(b)+'T12:00:00')-new Date(String(a)+'T12:00:00'))/864e5);
 const st=document.createElement('style');
 st.textContent='.p17{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:10px;margin:10px 0}'+
  '.p17 h3{margin:0 0 8px;font-size:15px}'+
  '.p17area{font-size:12px;font-weight:800;color:#14213d;background:#eef1f7;border-radius:8px;padding:5px 9px;display:inline-block;margin:10px 0 4px}'+
  '.p17row{display:flex;gap:8px;align-items:flex-start;padding:9px 2px;border-bottom:1px solid #eef1f7;flex-wrap:wrap}'+
  '.p17row:last-child{border-bottom:0}'+
  '.p17row .g{flex:1;min-width:150px}.p17row b{font-size:14px}'+
  '.p17row small{display:block;color:#5a6478;font-size:11.5px;line-height:1.55}'+
  '.p17row .why{color:#a3651a;font-weight:700}'+
  '.p17b{background:#14213d;color:#fff;border:0;border-radius:8px;padding:7px 9px;font-size:12.5px;font-family:inherit}'+
  '.p17b.g{background:#0f9d58}.p17b.o{background:#6c7a99}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined')tabs.plan='📅 خطة اليوم';

 function build(){
  const S=store(),T=today17(),m0=T.slice(0,7);
  const accs=S.accounts||[],visits=S.visits||[],invs=S.invoices||[],pays=S.payments||[];
  const items=[];
  const lastVisit=a=>{const vs=visits.filter(v=>v.account_id==a.id).map(v=>String(v.date)).sort();return vs.length?vs[vs.length-1]:null};
  for(const a of accs){
   const due=visits.filter(v=>!v.done&&v.next&&v.next<=T&&v.account_id==a.id).sort((x,y)=>String(x.next).localeCompare(String(y.next)))[0];
   let bal=0,overdue=0,oldest=null;
   try{const L=ledger(S,a.id);bal=L.balance;overdue=L.overdue.reduce((x,r)=>x+r.rem,0);
     if(L.overdue.length){const ds=L.overdue.map(r=>r.due).sort();oldest=ds[0]}}catch(e){}
   const lv=lastVisit(a),dv=lv?days(lv,T):null;
   const reasons=[],score={};
   if(due){reasons.push({t:'ميعاد الزيارة '+(days(due.next,T)>0?'فات من '+days(due.next,T)+' يوم':'النهاردة'),w:100})}
   if(overdue>0.5){reasons.push({t:'متأخر عليه '+num17(overdue)+' جنيه'+(oldest?' من '+Math.abs(days(oldest,T))+' يوم':''),w:80})}
   else if(bal>0.5){reasons.push({t:'عليه '+num17(bal)+' جنيه',w:40})}
   if(lv&&dv>30){reasons.push({t:'مزرهوش من '+dv+' يوم',w:60})}
   if(!lv&&invs.some(v=>v.account_id==a.id)){reasons.push({t:'عميل بيشتري ومفيش زيارة مسجلة',w:55})}
   if(!reasons.length)continue;
   const w=Math.max(...reasons.map(r=>r.w))+(bal>0?10:0);
   items.push({a,reasons,w,bal,overdue,area:(a.city||'من غير منطقة').trim()||'من غير منطقة',lv,dv});
  }
  items.sort((x,y)=>y.w-x.w);
  return items;
 }
 window.t17share=()=>{
  const it=build();if(!it.length){alert('مفيش عملاء في خطة النهاردة');return}
  let t='خطة النهاردة — '+fdate(today17())+'\n';
  let cur='';
  it.slice(0,20).forEach((x,i)=>{if(x.area!==cur){cur=x.area;t+='\n['+cur+']\n'}t+=(i+1)+') '+x.a.name+' — '+x.reasons.map(r=>r.t).join(' / ')+'\n'});
  window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank');
 };
 V.plan=function(){
  const it=build(),T=today17();
  let h='<h3>📅 خطة النهاردة — '+fdate(T)+'</h3>';
  if(!it.length)return h+'<div class=p17><p class=hint>مفيش حاجة مستحقة النهاردة. لو عايز تزور عملاء جدد، افتح «العملاء» واختار منطقتك.</p></div>';
  const areas={};it.forEach(x=>{(areas[x.area]=areas[x.area]||[]).push(x)});
  h+='<p class=hint>'+it.length+' عميل في '+Object.keys(areas).length+' منطقة — ابدأ بالأهم، وخلّي كل منطقة في مرة.</p>';
  h+='<p><button class="add sm" onclick="t17share()">📤 ابعتها لنفسك واتساب</button> <button class="add sm grey" onclick="t12route()">🧭 رتّب الطريق</button></p><div id=t12route></div>';
  for(const ar of Object.keys(areas)){
   h+='<div class=p17><div class=p17area>📍 '+esc17(ar)+' ('+areas[ar].length+')</div>';
   for(const x of areas[ar]){
    const a=x.a;
    h+='<div class=p17row><span class=g><b>'+esc17(a.name)+'</b>'+
      (a.type&&TY[a.type]?' <small style="display:inline">'+esc17(TY[a.type])+'</small>':'')+
      '<small class=why>'+x.reasons.map(r=>esc17(r.t)).join(' · ')+'</small>'+
      '<small>'+(a.contact?'المسؤول: '+esc17(a.contact)+' · ':'')+(a.phone?'<span dir=ltr>'+esc17(a.phone)+'</span>':'')+'</small>'+
      '</span>'+
      (a.lat?'<a class="p17b o" href="'+mapUrl(a.lat,a.lng)+'" target=_blank rel=noopener>📍</a>':'')+
      (a.phone?'<button class="p17b o" onclick="t17wa('+a.id+')">واتساب</button>':'')+
      '<button class="p17b g" onclick="t17visit('+a.id+')">زيارة</button>'+
      '<button class="p17b" onclick="t13inv('+a.id+')">فاتورة</button>'+
      (x.bal>0.5?'<button class="p17b" onclick="t13pay('+a.id+')">تحصيل</button>':'')+
      '</div>';
   }
   h+='</div>';
  }
  return h;
 };
 window.t17visit=id=>{try{go('visits');setTimeout(()=>{const f=document.querySelector('form[onsubmit="visitAdd(event)"]');
   if(f&&f.account_id)f.account_id.value=id;window.scrollTo(0,0)},350)}catch(e){}};
 window.t17wa=id=>{const S=store(),a=(S.accounts||[]).find(x=>x.id==id)||{},c=S.cfg||{};
  const t='مساء الخير'+(a.contact?' '+a.contact:'')+'،\nمعك '+(c.dist||'')+' من '+(c.company_ar||'')+'.\nحابب أعدي عليك'+(a.city?' في '+a.city:'')+' قريب — إمتى يناسبك؟';
  window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};
 /* زرار خطة اليوم في شاشة المندوب */
 if(typeof V!=='undefined'&&V.dash){const _d17=V.dash;V.dash=async function(){const h=await _d17();
  if(!(window.isRep&&isRep()))return h;
  return h.replace('🧾 فاتورة جديدة</button>','🧾 فاتورة جديدة</button><button class="add t13big" style="background:#14213d" onclick="go(\'plan\')">📅 خطة النهاردة — مين تزور وليه</button>')}};
})();
