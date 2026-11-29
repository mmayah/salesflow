/* SalesFlow round 12: الست ميزات.
   1) تارجت شهري لكل مندوب (الأدمن يحدده: عدد علب من كل صنف) مع متابعة التحقيق من بيانات الفريق.
   2) تارجت شهري لكل منطقة + إدارة المناطق (تقسيم مرجعي للمحافظات جاهز، والأدمن يعدل/يضيف/يمسح).
   3) زرار واتساب للفاتورة وكشف الحساب يبعت على رقم العميل مباشرة لو مسجل.
   4) تنبيه إعادة الطلب: العميل اللي فات ميعاد طلبه المعتاد حسب معدل فواتيره.
   5) ترتيب زيارات النهارده كخط سير (أقرب نقطة لأقرب نقطة) مع لينك مسار جوجل.
   6) لوحة ترتيب المناديب للشهر (مبيعات، فواتير، تحصيل، زيارات، نسبة التارجت).
   التخزين كله في نسخة الأدمن (t12rt/t12at/areas)، مفيش أي إضافات على Firebase. */
(function(){
 const repMode=()=>!!(window.isRep&&isRep());
 const T0=()=>TODAY();
 const MON=()=>TODAY().slice(0,7);
 let T12M=MON();
 const esc12=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const net=p=>(Number(p.price)||0)*(1-(Number(p.discount)||0)/100);
 const inMonth=(d,m)=>String(d||'').slice(0,7)===m;
 const prodQty=(Sx,m)=>{const q={};(Sx.invoices||[]).forEach(v=>{if(!inMonth(v.date,m))return;(v.items||[]).forEach(it=>{q[it.product_id]=(q[it.product_id]||0)+(Number(it.qty)||0)})});return q};
 const salesVal=(Sx,m)=>(Sx.invoices||[]).filter(v=>inMonth(v.date,m)).reduce((a,v)=>a+(Number(v.total)||0),0);
 const paySum=(Sx,m)=>(Sx.payments||[]).filter(p=>inMonth(p.date,m)).reduce((a,p)=>a+(Number(p.amount)||0),0);
 const invCount=(Sx,m)=>(Sx.invoices||[]).filter(v=>inMonth(v.date,m)).length;
 const visCount=(Sx,m)=>(Sx.visits||[]).filter(v=>inMonth(v.date,m)).length;
 const bar=(pct)=>{const w=Math.max(0,Math.min(100,Math.round(pct||0)));return '<div class=hb><span class=hbw><i style="width:'+Math.max(2,w)+'%"></i></span><b>'+(pct==null?'—':Math.round(pct)+'%')+'</b></div>'};
 /* ---------- المناطق ---------- */
 const GOVS=[['القاهرة',3],['الجيزة',3],['الإسكندرية',2],['القليوبية',2],['الشرقية',2],['الغربية',2],['المنوفية',2],['البحيرة',2],['الدقهلية',2],['كفر الشيخ',2],['الفيوم',2],['بني سويف',2],['المنيا',2],['أسيوط',2],['سوهاج',2],['قنا',2],['دمياط',1],['بورسعيد',1],['الإسماعيلية',1],['السويس',1],['الأقصر',1],['أسوان',1],['البحر الأحمر',1],['مطروح',1],['شمال سيناء',1],['جنوب سيناء',1],['الوادي الجديد',1]];
 function ensureAreas(S){if(S.areas)return;S.areas=[];GOVS.forEach(g=>{const nm=g[0],k=g[1];for(let i=1;i<=k;i++)S.areas.push({id:nid(S,'areas'),name:k>1?nm+' '+i:nm})})}
 window.t12AreaAdd=()=>{const el=document.getElementById('t12areanew');const nm=String(el&&el.value||'').trim();if(!nm)return alert('اكتب اسم المنطقة الأول');
  const s=store();ensureAreas(s);s.areas.push({id:nid(s,'areas'),name:nm});save(s);render()};
 window.t12AreaRen=id=>{const s=store();const a=(s.areas||[]).find(x=>x.id==id);if(!a)return;
  const nm=prompt('اسم المنطقة:',a.name);if(!nm||!String(nm).trim())return;a.name=String(nm).trim();save(s);render()};
 window.t12AreaDel=id=>{const s=store();const a=(s.areas||[]).find(x=>x.id==id);if(!a)return;
  const linked=s.accounts.filter(x=>x.area_id==id).length;
  if(!confirm('تمسح منطقة "'+a.name+'"؟'+(linked?' ('+linked+' عميل مربوطين بيها هيتفك ربطهم)':'')))return;
  s.areas=s.areas.filter(x=>x.id!=id);s.accounts.forEach(x=>{if(x.area_id==id)delete x.area_id});
  s.t12at=(s.t12at||[]).filter(t=>t.area_id!=id);save(s);render()};
 window.t12AreaLink=id=>{const s=store();const a=(s.areas||[]).find(x=>x.id==id);if(!a)return;
  const q=prompt('اربط كل العملاء اللي المنطقة/المدينة بتاعتهم فيها كلمة:',a.name.replace(/\s+\d+$/,''));if(q==null)return;
  const w=String(q).trim();if(!w)return;let c=0;s.accounts.forEach(x=>{if(String(x.city||'').indexOf(w)>=0){x.area_id=id;c++}});
  save(s);alert('اتربط '+c+' عميل بمنطقة "'+a.name+'"');render()};
 const areaAccs=(Sx,id)=>(Sx.accounts||[]).filter(a=>a.area_id==id).map(a=>a.id);
 /* ---------- تارجت المناديب ---------- */
 window.t12Feed=async()=>{if(window.r7load){try{await r7load()}catch(e){}}render()};
 window.t12mSet=v=>{T12M=v||MON();render()};
 window.t12rtSave=uid=>{const s=store();s.t12rt=s.t12rt||[];const prods=s.products||[];
  prods.forEach(p=>{const el=document.getElementById('t12rt_'+uid+'_'+p.id);const u=Math.max(0,Number(el&&el.value)||0);
   const row=s.t12rt.find(t=>t.uid===uid&&t.month===T12M&&t.product_id===p.id);
   if(row){if(u)row.units=u;else s.t12rt=s.t12rt.filter(t=>t!==row)}
   else if(u)s.t12rt.push({uid,month:T12M,product_id:p.id,units:u})});
  save(s);alert('اتحفظ التارجت ✅');render()};
 window.t12atSave=aid=>{const s=store();s.t12at=s.t12at||[];(s.products||[]).forEach(p=>{const el=document.getElementById('t12at_'+aid+'_'+p.id);const u=Math.max(0,Number(el&&el.value)||0);
   const row=s.t12at.find(t=>t.area_id===aid&&t.month===T12M&&t.product_id===p.id);
   if(row){if(u)row.units=u;else s.t12at=s.t12at.filter(t=>t!==row)}
   else if(u)s.t12at.push({area_id:aid,month:T12M,product_id:p.id,units:u})});
  save(s);alert('اتحفظ تارجت المنطقة ✅');render()};
 const rtGet=(s,uid,pid)=>{const t=(s.t12rt||[]).find(t=>t.uid===uid&&t.month===T12M&&t.product_id===pid);return t?t.units:''};
 const atGet=(s,aid,pid)=>{const t=(s.t12at||[]).find(t=>t.area_id===aid&&t.month===T12M&&t.product_id===pid);return t?t.units:''};
 const tgtVal=(s,rows)=>rows.reduce((a,t)=>{const p=(s.products||[]).find(p=>p.id==t.product_id);return a+(p?net(p)*(Number(t.units)||0):0)},0);
 /* ---------- أقسام التارجت والترتيب (أدمن) ---------- */
 function t12tgtHtml(){
  const s=store();ensureAreas(s);save(s);
  const reps=typeof t7reps==='function'?t7reps():[];
  const prods=s.products||[];const m=T12M;
  let h='<h3>🎯 تارجت المناديب والمناطق</h3><label class=fl>الشهر<input type=month value="'+m+'" onchange="t12mSet(this.value)"></label>';
  if(!reps.length)h+='<div class=panel><p class=hint>محتاج بيانات الفريق علشان تعرض التارجت والترتيب.</p><button class=add onclick="t12Feed()">🔄 تحميل بيانات الفريق</button></div>';
  /* تارجت المناديب */
  reps.forEach(r=>{const Sx=typeof t7state==='function'?t7state(r.uid):null;
   h+='<div class=panel><b>👤 '+esc12(r.name)+'</b>';
   if(!Sx){h+='<p class=hint>بياناته لسه ما اتحملتش. <button class="add sm" onclick="t12Feed()">تحميل</button></p></div>';return}
   const q=prodQty(Sx,m);
   h+='<table><tr><th>الصنف</th><th>تارجت (علب)</th><th>اتباع</th><th>النسبة</th></tr>';
   let tv=0,sv=0;
   prods.forEach(p=>{const t=rtGet(s,r.uid,p.id),sold=q[p.id]||0;
    if(t)tv+=net(p)*t;sv+=sold*net(p);
    h+='<tr><td>'+esc12(p.name)+'</td><td><input id="t12rt_'+r.uid+'_'+p.id+'" type=number min=0 style="width:80px" value="'+t+'"></td><td>'+sold+'</td><td>'+(t?Math.round(100*sold/t)+'%':'—')+'</td></tr>'});
   h+='</table>'+(tv?'<p>قيمة التارجت: '+n(Math.round(tv))+' جنيه — المباع: '+n(Math.round(sv))+' جنيه</p>'+bar(100*sv/tv):'<p class=hint>لسه محددتش تارجت للشهر ده.</p>')+'<button class="add sm" onclick="t12rtSave(\''+r.uid+'\')">💾 حفظ تارجت '+esc12(r.name)+'</button></div>'});
  /* المناطق */
  h+='<h3>🗺️ المناطق ('+s.areas.length+')</h3><p class=hint>تقسيم مرجعي للمحافظات اتضاف جاهز — عدل أو امسح أو ضيف براحتك. العميل بيتربط بالمنطقة من زرار "اربط" (بيطابق كلمى المدينة) أو بيتاخد مع قائمة مندوب.</p>';
  h+='<div class=brandrow><input id=t12areanew placeholder="منطقة جديدة"> <button class="add sm" onclick="t12AreaAdd()">➕ ضيف منطقة</button></div>';
  const repAccArea={};reps.forEach(r=>{const Sx=typeof t7state==='function'?t7state(r.uid):null;if(Sx)repAccArea[r.uid]=Sx});
  s.areas.forEach(a=>{const own=areaAccs(s,a.id);
   let soldQ={};const allIds=new Set(own);
   const accSets=[{Sx:s,ids:own}];
   reps.forEach(r=>{const Sx=repAccArea[r.uid];if(!Sx)return;const ids=areaAccs(Sx,a.id);accSets.push({Sx,ids})});
   accSets.forEach(x=>{const qq={};(x.Sx.invoices||[]).forEach(v=>{if(!inMonth(v.date,m)||x.ids.indexOf(v.account_id)<0)return;(v.items||[]).forEach(it=>{soldQ[it.product_id]=(soldQ[it.product_id]||0)+(Number(it.qty)||0)})})});
   const hasT=(s.t12at||[]).some(t=>t.area_id===a.id&&t.month===m);
   h+='<details class=addbox><summary>📍 '+esc12(a.name)+' <small class=hint>('+own.length+' عميل عندك)</small></summary><div class=abody>'
    +'<div class=brandrow><button class="add sm grey" onclick="t12AreaRen('+a.id+')">✏️ إعادة تسمية</button> <button class="add sm" onclick="t12AreaLink('+a.id+')">🔗 اربط عملاء بالمدينة</button> <button class=x onclick="t12AreaDel('+a.id+')">× مسح</button></div>'
    +'<table><tr><th>الصنف</th><th>تارجت (علب)</th><th>اتباع</th><th>النسبة</th></tr>';
   prods.forEach(p=>{const t=atGet(s,a.id,p.id),sold=soldQ[p.id]||0;
    h+='<tr><td>'+esc12(p.name)+'</td><td><input id="t12at_'+a.id+'_'+p.id+'" type=number min=0 style="width:80px" value="'+t+'"></td><td>'+sold+'</td><td>'+(t?Math.round(100*sold/t)+'%':'—')+'</td></tr>'});
   h+='</table><button class="add sm" onclick="t12atSave('+a.id+')">💾 حفظ تارجت المنطقة</button>'+(hasT?'':' <span class=hint>لسه مفيش تارجت للشهر ده</span>')+'</div></details>'});
  /* لوحة الترتيب */
  h+='<h3>🏆 لوحة ترتيب المناديب — '+m+'</h3>';
  if(reps.length){const board=reps.map(r=>{const Sx=repAccArea[r.uid]||(typeof t7state==='function'?t7state(r.uid):null);
    const sv=Sx?salesVal(Sx,m):0,tt=tgtVal(s,(s.t12rt||[]).filter(t=>t.uid===r.uid&&t.month===m));
    return {name:r.name,sales:sv,invs:Sx?invCount(Sx,m):0,pays:Sx?paySum(Sx,m):0,visits:Sx?visCount(Sx,m):0,pct:tt?100*sv/tt:null,noData:!Sx}});
   board.sort((a,b)=>b.sales-a.sales);
   const medal=i=>i===0?'🥇':i===1?'🥈':i===2?'🥉':(i+1)+'.';
   h+=board.map((b,i)=>'<div class="invrow vcard"><span class=no>'+medal(i)+'</span><span class=m><b>'+esc12(b.name)+'</b>'+(b.noData?' <small class=hint>(بياناته لسه ما اتحملتش)</small>':'')
    +'<br><small>مبيعات: <b>'+n(Math.round(b.sales))+'</b> جنيه · فواتير: '+b.invs+' · تحصيل: '+n(Math.round(b.pays))+' · زيارات: '+b.visits+'</small>'+(b.pct!=null?bar(b.pct):'<br><small class=hint>مفيش تارجت محدد للشهر ده</small>')+'</span></div>').join('')}
  else h+='<p class=hint>حمل بيانات الفريق الأول.</p>';
  return h}
 if(typeof V!=='undefined'&&V.targets){const _tg12=V.targets;V.targets=function(){const h=_tg12();if(repMode())return h;return h+t12tgtHtml()}}
 /* ---------- تاب المتأخرون ---------- */
 if(typeof tabs!=='undefined'&&!tabs.late){const NT={};let done=false;for(const k in tabs){NT[k]=tabs[k];if(k==='dormant'){NT.late='اتأخر عليهم ⏰';done=true}}if(!done)NT.late='اتأخر عليهم ⏰';for(const k in tabs)delete tabs[k];Object.assign(tabs,NT)}
 function lateRows(Sx,owner,own){const out=[],T=T0();
  (Sx.accounts||[]).forEach(a=>{let odSum=0,odDays=0;try{const L=ledger(Sx,a.id);odSum=L.overdue.reduce((x,r)=>x+r.rem,0);if(L.overdue.length)odDays=daysBetween(L.overdue[0].due,T)}catch(e){}
   const vs=(Sx.visits||[]).filter(v=>v.account_id==a.id).map(v=>v.date).sort();
   const lastV=vs.length?vs[vs.length-1]:null;const dv=lastV?daysBetween(lastV,T):null;
   const hasInv=(Sx.invoices||[]).some(v=>v.account_id==a.id);
   /* دمج "العملاء الواقفين": اللي مشتراش من المدة المحددة في الإعدادات برضه يظهر هنا */
   const is2=(Sx.invoices||[]).filter(v=>v.account_id==a.id).map(v=>v.date).sort();const lastI=is2.length?is2[is2.length-1]:null;
   const dib=lastI?daysBetween(lastI,T):null;const dd=+((Sx.cfg||{}).dormant_days)||60;
   const buyDorm=(dib!=null&&dib>=dd)?dib:null;
   if(odSum>0.005||(dv!=null&&dv>30)||(dv==null&&hasInv)||buyDorm)out.push({a,odSum:r2(odSum),odDays,lastV,dv,buyDorm,owner,own})});
  out.sort((x,y)=>(y.odSum-x.odSum)||((y.dv||999)-(x.dv||999)));return out}
 window.t12lateWa=(name,phone,amt)=>{const t='مساء الخير، مع حضرتك '+name+'.\n'+(amt>0?'متأخر عليك '+n(Math.round(amt))+' جنيه من الحساب. ':'')+'نود التذكير بالميعاد ونتمنى نخدمك قريب.';
  const p=waPhone(phone);if(p)window.open('https://wa.me/'+p+'?text='+encodeURIComponent(t),'_blank');else shareText(t)};
 window.t12stmt=id=>{try{stmtAcc=id}catch(e){}go('statement')};
 if(typeof V!=='undefined')V.late=function(){
  const s=store();let rows=lateRows(s,'أنت',1);
  if(!repMode()&&typeof t7reps==='function'){t7reps().forEach(r=>{const Sx=typeof t7state==='function'?t7state(r.uid):null;if(Sx)rows=rows.concat(lateRows(Sx,r.name,0))})}
  let h='<h3>⏰ اتأخر عليهم ('+rows.length+')</h3><p class=hint>العملاء اللي عليهم فلوس فاتت ميعادها، أو معملناش معاهم زيارة من أكتر من ٣٠ يوم. عند المندوب بيظهر عملاؤه هو بس، وعندك انت بتظهر قائمتك وقوائم المناديب مدموجة.</p>';
  if(!repMode())h+='<p><button class="add sm" onclick="t12Feed()">🔄 تحديث بيانات الفريق</button></p>';
  h+=rows.map(r=>'<div class="invrow vcard"><span class=no>'+(r.odSum>0?'💰':'🚶')+'</span><span class=m><b>'+esc12(r.a.name)+'</b> '+(r.own?'':'<small class=hint>· عند '+esc12(r.owner)+'</small>')
   +(r.odSum>0?'<br><small class=over>متأخر '+n(Math.round(r.odSum))+' جنيه'+(r.odDays?' (أقدمها فايت من '+r.odDays+' يوم)':'')+'</small>':'')
   +'<br><small>'+(r.lastV?('آخر زيارة: '+fdate(r.lastV)+' (من '+r.dv+' يوم)'):'مفيش زيارة مسجلة')+'</small>'+(r.buyDorm?'<br><small>🛒 مشتروش من '+r.buyDorm+' يوم</small>':'')+'</span>'
   +'<span class=vbtns><button class="add sm" onclick="t12lateWa(\''+esc12(r.a.name).replace(/'/g,'')+'\',\''+esc12(r.a.phone||'')+'\','+r.odSum+')">واتساب</button>'+(r.own?'<button class="add sm" onclick="t12stmt('+r.a.id+')">كشف حساب</button>':'')+'</span></div>').join('')||'<p class=hint>مفيش متأخرين 🎉</p>';
  return h};
 /* ---------- تنبيه إعادة الطلب ---------- */
 if(window.alerts){const _al12=window.alerts;window.alerts=function(){const out=_al12();try{const s=store(),T=T0();
   (s.accounts||[]).forEach(a=>{const ds=(s.invoices||[]).filter(v=>v.account_id==a.id).map(v=>v.date).sort();if(ds.length<2)return;
    const cyc=daysBetween(ds[0],ds[ds.length-1])/(ds.length-1);if(cyc<3)return;const gap=daysBetween(ds[ds.length-1],T);
    if(gap>cyc)out.push({lvl:'amber',ic:'🔁',txt:a.name+': فات ميعاد طلبه المعتاد (بيطلب كل حوالي '+Math.round(cyc)+' يوم، آخر فاتورة من '+gap+' يوم)',tab:'late',acc:a.id,key:'ro'+a.id})});
   out.sort((a,b)=>(a.lvl==='red'?0:1)-(b.lvl==='red'?0:1))}catch(e){}return out}}
 /* ---------- خط سير النهارده ---------- */
 window.t12route=async()=>{const box=document.getElementById('t12route');if(!box)return;box.innerHTML='<p class=hint>جاري الترتيب...</p>';
  const s=store(),T=T0();
  let cand=s.visits.filter(v=>!v.done&&v.next===T).map(v=>v.account_id);
  if(!cand.length)cand=s.visits.filter(v=>v.date===T).map(v=>v.account_id);
  cand=[...new Set(cand)];
  const pts=cand.map(id=>s.accounts.find(a=>a.id==id)).filter(a=>a&&a.lat);
  if(pts.length<2){box.innerHTML='<p class=hint>محتاج على الأقل عميلين ليهم موقع محفوظ في زيارات النهارده. احفظ موقع العميل من الزيارة (زرار "احفظ كموقع العميل") أو من بياناته.</p>';return}
  let start=null;try{start=await new Promise((ok,no)=>{navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude}),()=>ok(null),{timeout:8000,maximumAge:60000})})}catch(e){}
  const R=6371000,r=x=>x*Math.PI/180,dist=(a,b,c,d)=>{const h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(h)))};
  const order=[],pool=pts.slice();let cur=start?{lat:start.lat,lng:start.lng}:pool[0];
  if(!start)order.push(pool.shift());
  while(pool.length){let bi=0,bd=1e18;pool.forEach((p,i)=>{const d=dist(cur.lat,cur.lng,p.lat,p.lng);if(d<bd){bd=d;bi=i}});
   const nx=pool.splice(bi,1)[0];order.push(nx);cur=nx}
  const legs=[];let prev=start;let total=0;
  order.forEach((p,i)=>{const d=prev?dist(prev.lat,prev.lng,p.lat,p.lng):0;total+=d;legs.push({p,d});prev=p});
  const wps=order.map(p=>p.lat+','+p.lng);
  const url='https://www.google.com/maps/dir/?api=1'+(start?'&origin='+start.lat+','+start.lng:'')+'&destination='+wps[wps.length-1]+(wps.length>2?'&waypoints='+encodeURIComponent(wps.slice(start?0:1,-1).join('|')):'');
  box.innerHTML='<p><b>📍 الترتيب المقترح ('+order.length+' زيارة، حوالي '+(total/1000).toFixed(1)+' كم'+(start?'':' — من غير نقطة بداية')+')</b></p>'
   +legs.map((l,i)=>'<div class="al amber"><b>'+(i+1)+'.</b> '+esc12(l.p.name)+(i||start?' <small>'+(l.d>=1000?(l.d/1000).toFixed(1)+' كم':l.d+' م')+'</small>':' <small>(البداية)</small>')+'</div>').join('')
   +'<p><a class="add lnk" href="'+url+'" target=_blank rel=noopener>🗺️ افتح المسار في خرائط جوجل</a></p>'};
 if(typeof V!=='undefined'&&V.visits){const _vv12=V.visits;V.visits=function(){const h=_vv12();
   return h+'<div class="panel noprint"><b>🧭 خط سير النهارده</b><p class=hint>بيرتب زيارات النهارده (اللي ميعادها النهارده أو اتسجلت النهارده) من أقرب نقطة لأقرب نقطة، ويطلعلك مسار جاهز على خرائط جوجل.</p><button class=add onclick="t12route()">📍 رتّب الزيارات</button><div id=t12route></div></div>'}}
 /* ---------- واتساب مباشر للفاتورة والكشف ---------- */
 const wa12=(t,ph)=>{const p=typeof waPhone==='function'?waPhone(ph):'';if(p)window.open('https://wa.me/'+p+'?text='+encodeURIComponent(t),'_blank');else shareText(t)};
 window.shareInv=id=>{const S=store(),v=S.invoices.find(x=>x.id==id);if(!v)return;const a=S.accounts.find(x=>x.id==v.account_id)||{},c=S.cfg||{};
  let t='فاتورة رقم '+v.number+'\n'+(c.company_ar||'')+'\nالعميل: '+(a.name||'')+'\nالتاريخ: '+fdate(v.date)+'\n';
  (v.items||[]).forEach((it,i)=>{const p=S.products.find(p=>p.id==it.product_id)||{};t+=(i+1)+') '+(p.name||'')+' × '+n(it.qty)+' = '+n(it.total)+'\n'});
  t+='الإجمالي قبل الخصم: '+n(v.subtotal)+'\nالخصم: '+n(v.discount)+'%\nالإجمالي المطلوب: '+n(v.total)+' جنيه';
  wa12(t,a.phone)};
 window.shareStmt=()=>{const S=store(),a=S.accounts.find(x=>x.id==stmtAcc);if(!a)return;const L=ledger(S,a.id),c=S.cfg||{};
  const t='كشف حساب - '+(c.company_ar||'')+'\nالعميل: '+(a.name||'')+'\nإجمالي الفواتير: '+n(L.owed)+'\nالمدفوع: '+n(L.paid)+'\nالمرتجعات: '+n(L.ret)+'\nالمتبقي: '+n(L.balance)+' جنيه';
  wa12(t,a.phone)};
 /* ---------- اسم المندوب: تعديل من الأدمن + المندوب يكتبه بنفسه ---------- */
 window.t12rename=async(uid,old)=>{const nm=prompt('اسم المندوب:',old||'');if(!nm||!String(nm).trim())return;const name=String(nm).trim();
  try{await cloudRenameRep(uid,name)}catch(e){return alert(e&&e.message?e.message:e)}
  try{const S=await cloudRepFetch(uid);if(S){S.cfg=Object.assign({},S.cfg||{},{repname:name});await cloudRepSave(uid,S)}}catch(e){}
  try{if(window.T5){T5.list=null;t5load()}}catch(e){}try{if(window.r7load)await r7load()}catch(e){}render()};
 /* زرار تعديل الاسم في قائمة حسابات المناديب بالإعدادات */
 if(typeof V!=='undefined'&&V.settings){const _s12b=V.settings;V.settings=function(){let h=_s12b();if(repMode())return h;
  h=h.replace(/<button class="add sm" data-n="([^"]*)" onclick="t5view\('([^']+)',this\.dataset\.n\)">/g,
   (m,nm,uid)=>'<button class="add sm grey" data-n="'+nm+'" onclick="t12rename(\''+uid+'\',this.dataset.n)">✏️ الاسم</button>'+m);
  return h}}
 /* المندوب اللي ملوش اسم يكتبه بنفسه أول مرة (بيتحفظ في نسخته والأدمن يتبناه) */
 if(repMode())setTimeout(()=>{try{const w=JSON.parse(localStorage.getItem('sf.who')||'null');
  if(w&&w.rep&&!w.name&&!localStorage.getItem('sf.nameasked')){localStorage.setItem('sf.nameasked','1');
   const nm=prompt('اكتب اسمك علشان يظهر في الترحيب وعند مديرك:','');
   if(nm&&String(nm).trim()){const s=store();s.cfg=s.cfg||{};s.cfg.repname=String(nm).trim();save(s);
    localStorage.removeItem('sf.who');if(window.r11who)r11who().then(()=>{try{render()}catch(e){}})}}}catch(e){}},3200);
 /* الأدمن يتبنى الاسم اللي المندوب كتبه لو الاسم في القائمة فاضي أو "مندوب" */
 if(window.cloudTeamFeed&&!repMode()){const _tf12=window.cloudTeamFeed;window.cloudTeamFeed=async function(){const f=await _tf12.apply(null,arguments);
  try{if(f&&f.reps&&window.cloudRenameRep)for(const r of f.reps){const S=f.data&&f.data[r.uid];
   if(S&&S.cfg&&S.cfg.repname&&(!r.name||r.name==='مندوب')&&S.cfg.repname!=='مندوب'){
    try{await cloudRenameRep(r.uid,S.cfg.repname);r.name=S.cfg.repname}catch(e){}}}}catch(e){}
  return f}}
})();
