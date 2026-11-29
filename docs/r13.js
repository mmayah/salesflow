/* SalesFlow round 13: جولة التبسيط + خروج المندوبين.
   1) المندوب: شاشة واحدة "شغل النهاردة" (مين يزور، مين عليه فلوس، زرار فاتورة)
      وكل الصفحات التانية في قائمة ☰ مخبية.
   2) الأدمن: نفس الصلاحيات بس في 5 أقسام بدل 6، وتاب "الواقفين" (dormant) اتدمج
      جوه "اتأخر عليهم" (نفس الفكرة: عملاء مزرهمش من فترة) فاتشال من القوائم.
   3) خروج مندوب: زرار "نقل الشغل" بينسخ عملاءه وأرصدة مديونياتهم (كفاتورة رصيد
      مرحّل) وزياراتهم الجاية لمندوب تاني، والتاريخ كله يفضل في نسخة القديم باسمه.
      الإيقاف نفسه موجود من ريل 5 (cloudSetDisabled يمنع الدخول والبيانات بتفضل).
   مبدأ التصميم: المنطقة والعميل والمنتج ثوابت — النقل بيحرك العميل بمنطقته
   ومديونيته، من غير ما يمس حاجة من تاريخ المندوب القديم. */
(function(){
 const repMode=()=>!!(window.isRep&&isRep());
 const T0=()=>TODAY();
 const esc13=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const st=document.createElement('style');
 st.textContent='.t13sec{background:#fff;border:1px solid #d5dbe8;border-radius:10px;padding:10px;margin:10px 0}'+
  '.t13sec h3{margin:0 0 6px;font-size:15px}'+
  '.t13big{display:block;width:100%;padding:13px;font-size:16px;font-weight:700;border-radius:10px;margin:8px 0}'+
  '.t13row{display:flex;align-items:center;gap:6px;padding:7px 2px;border-bottom:1px solid #eef1f7;flex-wrap:wrap}'+
  '.t13row:last-child{border-bottom:0}.t13row .g{flex:1;min-width:120px}';
 document.head.appendChild(st);
 /* ---------- 1) شاشة شغل النهاردة للمندوب ---------- */
 window.t13inv=id=>{const s=store();const a=(s.accounts||[]).find(x=>x.id==id);if(!a)return;
  try{draft={account_id:a.id,rep_id:(typeof D!=='undefined'&&D.reps&&D.reps[0])?D.reps[0].id:'',dist:(s.cfg&&s.cfg.dist)||'',date:T0(),discount:typeof accDisc==='function'?accDisc(a):0,items:[],reg:true,pend:{}}}catch(e){}
  window._invOpen=true;go('invoices')};
 window.t13pay=id=>{try{stmtAcc=id}catch(e){}go('payments')};
 window.t13menu=()=>{window._t13menu=!window._t13menu;nav()};
 window.t13homeGo=()=>{window._t13menu=false;go('dash')};
 function t13who(){try{return JSON.parse(localStorage.getItem('sf.who')||'null')}catch(e){return null}}
 function t13home(){
  const s=store(),T=T0();
  const acc=id=>(s.accounts||[]).find(a=>a.id==id)||{};
  /* الزيارات: مستحقة (ميعادها جه أو فات) + الخاملين */
  const due=(s.visits||[]).filter(v=>!v.done&&v.next&&v.next<=T);
  const stale=(s.accounts||[]).map(a=>{const vs=(s.visits||[]).filter(v=>v.account_id==a.id).map(v=>v.date).sort();const last=vs.length?vs[vs.length-1]:null;
    return{a,last,dv:last?daysBetween(last,T):null}})
   .filter(x=>(x.dv!=null&&x.dv>30)||(x.dv==null&&(s.invoices||[]).some(v=>v.account_id==x.a.id)))
   .sort((a,b)=>(b.dv||999)-(a.dv||999)).slice(0,5);
  /* الفلوس */
  const owed=(s.accounts||[]).map(a=>{let bal=0;try{bal=ledger(s,a.id).balance}catch(e){}return{a,bal}})
   .filter(x=>x.bal>0.005).sort((a,b)=>b.bal-a.bal);
  const owedTot=owed.reduce((t,x)=>t+x.bal,0);
  const w=t13who();
  let h='';
  if(w)h+='<div class=wlcm>👋 أهلاً '+(String(w.name||'').trim()?esc13(w.name):'بيك')+' <small>· شغل النهاردة — '+fdate(T)+'</small></div>';
  /* ملخص شغله هو بس للشهر: مبيعاته وتحصيلاته وتارجته (بيانات حد تاني مبتظهرش) */
  const m0=T.slice(0,7);
  const mySales=(s.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).reduce((t,v)=>t+(Number(v.total)||0),0);
  const myPays=(s.payments||[]).filter(p=>String(p.date).slice(0,7)===m0).reduce((t,p)=>t+(Number(p.amount)||0),0);
  h+='<div class=t13sec><h3>📊 شغلك الشهر ده</h3><p>مبيعاتك: <b>'+n(Math.round(mySales))+'</b> جنيه · تحصيلاتك: <b>'+n(Math.round(myPays))+'</b> جنيه</p>';
  const tm=s.t12mine;
  if(tm&&tm.month===m0&&tm.units&&Object.keys(tm.units).length){
   const q={};(s.invoices||[]).forEach(v=>{if(String(v.date).slice(0,7)!==m0)return;(v.items||[]).forEach(it=>{q[it.product_id]=(q[it.product_id]||0)+(Number(it.qty)||0)})});
   let tu=0,su=0;let rows='';
   (s.products||[]).forEach(p=>{const t=Number(tm.units[p.id])||0;if(!t)return;const sold=q[p.id]||0;tu+=t;su+=sold;
    rows+='<tr><td>'+esc13(p.name)+'</td><td>'+t+'</td><td>'+sold+'</td><td>'+Math.round(100*sold/t)+'%</td></tr>'});
   if(rows)h+='<h3>🎯 تارجتك</h3><table><tr><th>الصنف</th><th>تارجت</th><th>اتباع</th><th>٪</th></tr>'+rows+'</table><p>إجمالي إنجازك: <b>'+(tu?Math.round(100*su/tu):0)+'%</b></p>'}
  else h+='<p class=hint>الأدمن لسه محددش تارجت للشهر ده — أول ما يحدده هيظهر هنا.</p>';
  h+='</div>';
  h+='<button class="add t13big" onclick="window._invOpen=true;go(\'invoices\')">🧾 فاتورة جديدة</button>';
  /* مين عليه فلوس */
  h+='<div class=t13sec><h3>💰 مين عليه فلوس ('+owed.length+(owed.length?' — '+n(Math.round(owedTot))+' جنيه':'')+')</h3>';
  h+=owed.slice(0,12).map(x=>'<div class=t13row><span class=g><b>'+esc13(x.a.name)+'</b><br><small class=over>'+n(Math.round(x.bal))+' جنيه</small></span>'
   +'<button class="add sm" onclick="t13pay('+x.a.id+')">💵 تحصيل</button>'
   +(x.a.phone?'<button class="add sm grey" data-n="'+esc13(x.a.name).replace(/"/g,'')+'" data-p="'+esc13(x.a.phone)+'" onclick="t12lateWa(this.dataset.n,this.dataset.p,'+Math.round(x.bal)+')">واتساب</button>':'')
   +'<button class="add sm grey" onclick="t13inv('+x.a.id+')">🧾</button></div>').join('')||'<p class=hint>مفيش مديونيات 🎉</p>';
  h+='</div>';
  /* مين تزور */
  h+='<div class=t13sec><h3>🚶 مين تزور النهاردة ('+(due.length+stale.length)+')</h3>';
  h+=due.map(v=>{const a=acc(v.account_id);
   return '<div class=t13row><span class=g><b>'+esc13(a.name||'-')+'</b> <small>'+esc13((typeof PURP!=='undefined'&&PURP[v.purpose])||v.purpose||'')+'</small><br><small>'+(v.next<T?'فات ميعادها ':'ميعادها النهاردة')+(v.note?' — '+esc13(v.note):'')+'</small></span>'
    +(a.lat?'<a class="add sm grey lnk" href="'+mapUrl(a.lat,a.lng)+'" target=_blank rel=noopener>📍</a>':'')
    +'<button class="add sm" onclick="go(\'visits\')">سجّل</button></div>'}).join('');
  h+=stale.map(x=>'<div class=t13row><span class=g><b>'+esc13(x.a.name)+'</b><br><small>'+(x.last?'آخر زيارة من '+x.dv+' يوم':'مفيش زيارة مسجلة')+'</small></span>'
   +(x.a.lat?'<a class="add sm grey lnk" href="'+mapUrl(x.a.lat,x.a.lng)+'" target=_blank rel=noopener>📍</a>':'')
   +'<button class="add sm" onclick="go(\'visits\')">سجّل</button></div>').join('');
  if(!due.length&&!stale.length)h+='<p class=hint>مفيش زيارات مستحقة 🎉 — خطط زياراتك من قائمة الزيارات في ☰</p>';
  h+='<p><button class="add sm" onclick="t12route()">🧭 رتّب طريق النهاردة</button></p><div id=t12route></div></div>';
  return h;
 }
 if(typeof V!=='undefined'&&V.dash){const _d13=V.dash;V.dash=async function(){if(repMode())return t13home();return _d13()}}
 /* ---------- القوائم ---------- */
 const GR13=[['الرئيسية',['dash','today','alerts']],
  ['المبيعات',['invoices','payments','statement','quote','returns','sales','pipeline']],
  ['العملاء',['accounts','visits','map','late','followups']],
  ['المخزون',['products','stock','purchases']],
  ['الإدارة',['team','report','targets','reps','settings']]];
 const HIDE13={dormant:1}; /* اتدمج في "اتأخر عليهم" */
 function hideDormant(a){try{a.querySelectorAll('button').forEach(b=>{if((b.getAttribute('onclick')||'').indexOf("go('dormant')")>=0)b.remove()})}catch(e){}}
 const _nav13=window.nav;
 window.nav=function(){
  const a=document.getElementById('nav');if(!a)return;
  if(repMode()){
   if(window._t13menu){_nav13();hideDormant(a);
    a.insertAdjacentHTML('afterbegin','<div class=ng><button class="'+(cur==='dash'?'on':'')+'" onclick="t13homeGo()">🏠 شغل النهاردة</button><button onclick="t13menu()">✖ إخفاء</button></div>');return}
   a.innerHTML='<div class=ng><button class="'+(cur==='dash'?'on':'')+'" onclick="t13homeGo()">🏠 شغل النهاردة</button><button class="'+(cur==='invoices'?'on':'')+'" onclick="window._invOpen=true;go(\'invoices\')">🧾 فاتورة</button><button onclick="t13menu()">☰ القائمة</button></div>';return}
  /* أدمن: 5 أقسام */
  const used={};
  const gs=GR13.map(g=>{const ks=g[1].filter(k=>tabs[k]!=null&&!HIDE13[k]);ks.forEach(k=>used[k]=1);return[g[0],ks]});
  const rest=Object.keys(tabs).filter(k=>!used[k]&&!HIDE13[k]);
  if(rest.length)gs[gs.length-1][1]=gs[gs.length-1][1].concat(rest);
  const keyOf=c=>/^inv-/.test(c)?'invoices':/^rep:/.test(c)?'reps':c;
  const vis=gs.filter(g=>g[1].length),ck=keyOf(cur);
  const act=vis.find(g=>g[1].indexOf(ck)>=0)||vis[0];
  a.innerHTML='<div class=ng>'+vis.map(g=>`<button class="${g===act?'on':''}" onclick="go('${g[1].indexOf(ck)>=0?cur:g[1][0]}')">${g[0]}</button>`).join('')+'</div>'+
   (act&&act[1].length>1?'<div class=ns>'+act[1].map(k=>`<button class="${k===ck?'on':''}" onclick="go('${k}')">${tabs[k]}</button>`).join('')+'</div>':'');
  /* عداد طلبات الحذف المعلقة (ريل 10) — لازم يفضل باين بعد إعادة بناء القايمة */
  try{const c=window.t10pendCount?t10pendCount():0;if(c)a.querySelectorAll('button').forEach(b=>{const oc=b.getAttribute('onclick')||'';if((oc.indexOf("'team'")>=0||b.textContent.indexOf('الإدارة')>=0)&&b.querySelector('.reqb')==null)b.insertAdjacentHTML('beforeend','<span class=reqb>'+c+'</span>')})}catch(e){}};
 /* توضيح الدمج في تاب اتأخر عليهم */
 if(typeof V!=='undefined'&&V.late){const _l13=V.late;V.late=function(){const h=_l13();
  if(repMode())return h;
  return h.replace('</h3>','</h3><p class=hint>شاشة "العملاء الواقفين" اتدمجت هنا — اللي مزرهوش من ٣٠ يوم أو مشتراش من المدة المحددة في الإعدادات بيظهر في القايمة دي.</p>')}}
 /* ---------- 3) نقل شغل مندوب لمندوب ---------- */
 window.t13transfer=async(uid,name)=>{
  if(!(window.cloudRepFetch&&window.cloudRepSave))return alert('النقل محتاج السحابة');
  let reps=[];try{reps=(window.T5&&T5.list)||await cloudTeamList()}catch(e){}
  const others=(reps||[]).filter(r=>r.uid!==uid);
  if(!others.length)return alert('محتاج حساب المندوب الجديد يكون موجود الأول. اعمله من فورم "إنشاء حساب مندوب" فوق، وبعدها ارجع هنا.');
  const menu=others.map((r,i)=>(i+1)+') '+(r.name||'مندوب')+' ('+(r.email||'')+')').join('\n');
  const pick=prompt('نقل عملاء ومديونيات "'+name+'" لمين؟ اكتب الرقم:\n'+menu);if(pick==null)return;
  const t=others[Number(pick)-1];if(!t)return alert('الرقم ده مش صح');
  if(!confirm('هننسخ عملاء "'+name+'" وأرصدة مديونياتهم وزياراتهم الجاية لـ "'+(t.name||'المندوب الجديد')+'".\nفواتير وتاريخ "'+name+'" هتفضل زي ما هي باسمه في حسابه (تقدر ترجع ليها من "عرض البيانات").\nمتأكد؟'))return;
  let Sold;try{Sold=await cloudRepFetch(uid)}catch(e){return alert('مش قادر أقرا بيانات "'+name+'" من السحابة: '+(e&&e.message?e.message:e))}
  if(!Sold)return alert('مفيش بيانات محفوظة للمندوب ده على السحابة');
  let Tn;try{Tn=await cloudRepFetch(t.uid)}catch(e){return alert('مش قادر أقرا بيانات المندوب الجديد: '+(e&&e.message?e.message:e))}
  if(!Tn)return alert('المندوب الجديد لسه ما فتحش التطبيق — خليه يدخل بحسابه مرة الأول عشان تتجهز نسخته، وبعدها انقل.');
  Tn.products=Tn.products||[];Tn.accounts=Tn.accounts||[];Tn.invoices=Tn.invoices||[];Tn.visits=Tn.visits||[];Tn.followups=Tn.followups||[];Tn.payments=Tn.payments||[];Tn.returns=Tn.returns||[];
  /* المنتجات: طابقة بالاسم، والناقص يتضاف (المنتج ثابت) */
  const pmap={};(Sold.products||[]).forEach(p=>{let q=Tn.products.find(x=>x.name===p.name);
   if(!q){q=Object.assign({},p,{id:nid(Tn,'products')});Tn.products.push(q)}pmap[p.id]=q.id});
  /* العملاء: بنسخهم بمنطقتهم (area_id) وبياناتهم — العميل ثابت */
  const amap={};let moved=0,skipped=0;
  (Sold.accounts||[]).forEach(a=>{if(Tn.accounts.some(x=>String(x.name).trim()===String(a.name).trim())){skipped++;return}
   const na=Object.assign({},a,{id:nid(Tn,'accounts')});amap[a.id]=na.id;Tn.accounts.push(na);moved++});
  /* المديونية: فاتورة "رصيد مرحّل" بقيمة المتبقي على كل عميل — المديونية مربوطة بالعميل مش بالمندوب */
  let debtTot=0,debtCnt=0;
  (Sold.accounts||[]).forEach(a=>{if(amap[a.id]==null)return;let bal=0;try{bal=ledger(Sold,a.id).balance}catch(e){}
   if(bal>0.005){debtTot+=bal;debtCnt++;
    Tn.invoices.push({id:nid(Tn,'invoices'),number:'ترحيل-'+a.id,date:T0(),at:new Date().toISOString(),account_id:amap[a.id],
     rep_id:(Tn.reps&&Tn.reps[0])?Tn.reps[0].id:'',dist:'',discount:0,subtotal:r2(bal),total:r2(bal),items:[],note:'رصيد مرحّل من حساب '+name,tr:1,sales_ids:[]})}});
  /* الزيارات الجاية والمتابعات المفتوحة تتنقل عشان الشغل ما يقفش */
  let mv=0;(Sold.visits||[]).filter(v=>!v.done&&v.next&&v.next>=T0()&&amap[v.account_id]!=null).forEach(v=>{
   Tn.visits.push(Object.assign({},v,{id:nid(Tn,'visits'),account_id:amap[v.account_id]}));mv++});
  let mf=0;(Sold.followups||[]).filter(f=>!f.done&&amap[f.account_id]!=null).forEach(f=>{
   Tn.followups.push(Object.assign({},f,{id:nid(Tn,'followups'),account_id:amap[f.account_id]}));mf++});
  try{await cloudRepSave(t.uid,Tn)}catch(e){return alert('النقل ما تمش — مش قادر أحفظ نسخة المندوب الجديد: '+(e&&e.message?e.message:e))}
  alert('✅ اتنقل شغل "'+name+'" لـ "'+(t.name||'المندوب الجديد')+'":\n'+moved+' عميل'+(skipped?' ('+skipped+' اتخطوا لأنهم موجودين باسمهم عنده)':'')+'\n'+debtCnt+' رصيد مديونية مرحّل بقيمة '+n(Math.round(debtTot))+' جنيه\n'+mv+' زيارة جاية'+(mf?' و '+mf+' متابعة':'')+'\n\nتاريخ وفواتير "'+name+'" فضلت زي ما هي في حسابه.');
  try{if(window.T5){T5.list=null;t5load()}}catch(e){}try{if(window.r7load)await r7load()}catch(e){}
  if(confirm('عايز توقف حساب "'+name+'" دلوقتي؟ (دخوله هيتمنع، وبياناته كلها هتفضل موجودة ليك)')){try{await cloudSetDisabled(uid,true);alert('اتوقف حساب "'+name+'" ✅');try{if(window.T5){T5.list=null;t5load()}}catch(e){}}catch(e){alert(e&&e.message?e.message:e)}}
  render()};
 /* الأدمن: تارجت الشهر الحالي لكل مندوب يتزامن لنسخته (t12mine) عشان يشوفه هو بس */
 if(window.cloudTeamFeed&&!repMode()){const _tf13=window.cloudTeamFeed;
  window.cloudTeamFeed=async function(){const f=await _tf13.apply(null,arguments);
   try{if(f&&f.reps&&window.cloudRepSave){const s=store();const m=T0().slice(0,7);
    for(const r of f.reps){const S=f.data&&f.data[r.uid];if(!S)continue;
     const units={};(s.t12rt||[]).filter(t=>t.uid===r.uid&&t.month===m).forEach(t=>{units[t.product_id]=t.units});
     const tm={month:m,units};const had=S.t12mine;
     if((Object.keys(units).length||had)&&JSON.stringify(had||null)!==JSON.stringify(tm)){S.t12mine=tm;
      try{await cloudRepSave(r.uid,S)}catch(e){console.warn('t13 tgt sync',e)}}}}}catch(e){console.warn(e)}
   return f}}
 /* زرار النقل في قائمة حسابات المناديب بالإعدادات */
 if(typeof V!=='undefined'&&V.settings){const _s13=V.settings;V.settings=function(){let h=_s13();if(repMode())return h;
  h=h.replace(/<button class="add sm" data-n="([^"]*)" onclick="t5view\('([^']+)',this\.dataset\.n\)">/g,
   (m,nm,uid)=>'<button class="add sm grey" data-n="'+nm+'" onclick="t13transfer(\''+uid+'\',this.dataset.n)">🔀 نقل الشغل</button>'+m);
  return h}}
})();
