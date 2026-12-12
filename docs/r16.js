/* SalesFlow round 16: عهدة المندوب.
   الأدمن بيسجل حركات العهدة في نسخته هو (S.custody) — مفيش أي كتابة في نسخة المندوب، فمفيش خطر على بياناته:
   - تحميل بضاعة (load) / استرجاع بضاعة (return): كمية لكل صنف.
   - استلام نقدية (cash_in): المبلغ اللي المندوب سلّمه.
   العهدة الحالية بتتحسب: بضاعة محمّلة − مسترجعة − اللي اتباع في فواتيره، ونقدية محصّلة − اللي سلّمه.
   تنبيه لو النقدية قاعدة مع مندوب أكتر من عدد أيام (cfg.custody_days، افتراضي ٣). */
(function(){
 const R16={busy:false};
 const esc16=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const repMode16=()=>!!(window.isRep&&isRep());
 const today16=()=>window.r14day?r14day():new Date().toISOString().slice(0,10);
 const num16=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:2});
 const days16=(a,b)=>{const d1=new Date(String(a)+'T12:00:00'),d2=new Date(String(b)+'T12:00:00');return Math.round((d2-d1)/864e5)};
 const st=document.createElement('style');
 st.textContent='.c16{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:10px;margin:10px 0}'+
  '.c16 h3{margin:0 0 6px;font-size:15px}'+
  '.c16row{display:flex;gap:8px;align-items:center;padding:8px 2px;border-bottom:1px solid #eef1f7;flex-wrap:wrap}'+
  '.c16row:last-child{border-bottom:0}.c16row .g{flex:1;min-width:130px}'+
  '.c16row small{color:#5a6478;font-size:11.5px;display:block}'+
  '.c16b{background:#14213d;color:#fff;border:0;border-radius:8px;padding:7px 10px;font-size:12.5px;font-family:inherit}'+
  '.c16b.g{background:#0f9d58}.c16b.o{background:#6c7a99}.c16b.r{background:#c62828}'+
  '.c16warn{background:#fdecea;border:1px solid #f5c2bd;color:#8a1c14;border-radius:10px;padding:8px 10px;margin:8px 0;font-size:13px}'+
  '.c16ok{background:#e8f6ee;border:1px solid #b9e3c9;color:#0f6b3d;border-radius:10px;padding:8px 10px;margin:8px 0;font-size:13px}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined')tabs.custody='عهدة المناديب';
 try{if(typeof REPHIDE!=='undefined')REPHIDE.custody=1}catch(e){}
 try{if(typeof REPTABBLOCK!=='undefined')REPTABBLOCK.custody=1}catch(e){}

 function moves(){const s=store();if(!s.custody)s.custody=[];return s.custody}
 function pushMove(m){const s=store();s.custody=s.custody||[];m.id=nid(s,'custody');s.custody.push(m);save(s)}
 function delMove(id){const s=store();s.custody=(s.custody||[]).filter(x=>x.id!=id);save(s)}
 function prodName(S,id){const p=((S&&S.products)||[]).find(x=>x.id==id)||((typeof D!=='undefined'&&D.products)||[]).find(x=>x.id==id)||{};return p.name||('صنف '+id)}
 function calc(uid){
  const S=(window.r14state&&r14state(uid))||{};
  const mv=moves().filter(m=>m.uid===uid);
  const pays=(S.payments||[]).map(p=>({date:String(p.date||''),amount:+p.amount||0}))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const collected=pays.reduce((a,p)=>a+p.amount,0);
  const handed=mv.filter(m=>m.kind==='cash_in').reduce((a,m)=>a+(+m.amount||0),0);
  const cash=+(collected-handed).toFixed(2);
  let rem=handed,oldest=null;
  for(const p of pays){if(rem>=p.amount){rem-=p.amount;continue}oldest=p.date;break}
  const stock={};
  const add=(id,q)=>{if(!id||!q)return;stock[id]=(stock[id]||0)+q};
  mv.filter(m=>m.kind==='load').forEach(m=>add(m.product_id,+m.qty||0));
  mv.filter(m=>m.kind==='return').forEach(m=>add(m.product_id,-(+m.qty||0)));
  (S.invoices||[]).forEach(v=>(v.items||[]).forEach(it=>add(it.product_id,-(+it.qty||0))));
  const lines=Object.keys(stock).filter(id=>Math.abs(stock[id])>0.001).map(id=>({id,name:prodName(S,id),qty:stock[id]}));
  const cashDays=(cash>0.5&&oldest)?days16(oldest,today16()):0;
  return{cash,collected,handed,oldest,cashDays,lines,S,mv,
   loadedQty:mv.filter(m=>m.kind==='load').reduce((a,m)=>a+(+m.qty||0),0),
   soldQty:(S.invoices||[]).reduce((a,v)=>a+(v.items||[]).reduce((b,i)=>b+(+i.qty||0),0),0)};
 }
 /* exports for round 21 (عهدتي على شاشة المندوب) */
 window.r16calc=calc;window.r16move=pushMove;
 window.t16cash=(uid,name)=>{
  const c=calc(uid);
  const v=prompt('المبلغ اللي "'+name+'" سلّمه (نقدية استلمتها منه):',c.cash>0?String(Math.round(c.cash)):'');
  if(v==null)return;const amt=Number(v);if(!amt||amt<=0)return alert('اكتب مبلغ صحيح');
  if(amt>c.cash+0.5&&!confirm('المبلغ أكبر من النقدية المسجلة معاه ('+num16(c.cash)+'). أسجله برضه؟'))return;
  pushMove({uid,kind:'cash_in',date:today16(),amount:amt,note:'استلام نقدية',at:new Date().toISOString()});
  alert('✅ اتسجل استلام '+num16(amt)+' جنيه من '+name);render()};
 window.t16load=(uid,name)=>{
  const S=(window.r14state&&r14state(uid))||{};
  const prods=(S.products&&S.products.length?S.products:((typeof D!=='undefined'&&D.products)||[]));
  if(!prods.length)return alert('مفيش أصناف');
  const menu=prods.map((p,i)=>(i+1)+') '+p.name).join('\n');
  const pi=prompt('تحميل بضاعة لـ "'+name+'" — اكتب رقم الصنف:\n'+menu);
  if(pi==null)return;const p=prods[Number(pi)-1];if(!p)return alert('رقم غلط');
  const q=Number(prompt('كمية "'+p.name+'" اللي هتتحمّل له (علب):',''));
  if(!q||q<=0)return alert('اكتب كمية');
  pushMove({uid,kind:'load',product_id:p.id,date:today16(),qty:q,note:'تحميل عهدة',at:new Date().toISOString()});
  alert('✅ اتحمّل '+q+' من "'+p.name+'" لـ '+name);render()};
 window.t16ret=(uid,name)=>{
  const c=calc(uid);if(!c.lines.length)return alert('مفيش بضاعة في عهدته');
  const menu=c.lines.map((l,i)=>(i+1)+') '+l.name+' — في عهدته '+l.qty).join('\n');
  const li=prompt('استرجاع بضاعة من "'+name+'" — اكتب رقم الصنف:\n'+menu);
  if(li==null)return;const l=c.lines[Number(li)-1];if(!l)return alert('رقم غلط');
  const q=Number(prompt('كمية "'+l.name+'" اللي رجعت للمخزن:',''));
  if(!q||q<=0)return alert('اكتب كمية');
  pushMove({uid,kind:'return',product_id:Number(l.id),date:today16(),qty:q,note:'استرجاع عهدة',at:new Date().toISOString()});
  alert('✅ اتسجل استرجاع '+q+' من "'+l.name+'"');render()};
 window.t16del=id=>{if(!confirm('حذف حركة العهدة دي؟'))return;delMove(id);render()};

 /* ---------- صفحة العهدة ---------- */
 V.custody=function(){
  if(repMode16())return '<p class=hint>الصفحة دي للأدمن.</p>';
  const reps=(window.r14reps&&r14reps())||[];
  if(!reps.length){if(window.r14pull)r14pull();return '<h3>عهدة المناديب</h3><p class=hint>جاري تحميل قائمة المناديب...</p>'}
  const cfg=store().cfg||{},lim=Number(cfg.custody_days||3);
  const all=reps.map(r=>({r,c:calc(r.uid)}));
  const cashTot=all.reduce((a,x)=>a+(x.c.cash>0?x.c.cash:0),0);
  const late=all.filter(x=>x.c.cash>0.5&&x.c.cashDays>lim);
  const stockTot=all.reduce((a,x)=>a+x.c.lines.reduce((b,l)=>b+(l.qty>0?l.qty:0),0),0);
  let h='<h3>عهدة المناديب</h3>';
  h+='<div class=cards><div class=card>نقدية مع المناديب<b>'+num16(Math.round(cashTot))+'</b><small class=r14muted>جنيه</small></div>'+
     '<div class=card>نقدية قاعدة كتير<b class="'+(late.length?'over':'')+'">'+late.length+'</b><small class=r14muted>مندوب فوق '+lim+' أيام</small></div>'+
     '<div class=card>بضاعة في العهد<b>'+num16(stockTot)+'</b><small class=r14muted>علبة</small></div></div>';
  if(late.length)h+='<div class=c16warn>⚠️ نقدية قاعدة مع: '+late.map(x=>esc16(x.r.name||'مندوب')+' ('+num16(Math.round(x.c.cash))+' جنيه من '+x.c.cashDays+' يوم)').join('، ')+'</div>';
  for(const {r,c} of all){
   const nm=esc16(r.name||'مندوب');
   h+='<div class=c16><h3>'+nm+'</h3>';
   h+='<div class=c16row><span class=g><b>النقدية معه: '+num16(Math.round(c.cash))+' جنيه</b>'+
      '<small>محصّل '+num16(Math.round(c.collected))+' − سلّم '+num16(Math.round(c.handed))+'</small>'+
      (c.cash>0.5?'<small class="'+(c.cashDays>lim?'over':'')+'">'+(c.oldest?('أقدم نقدية من '+c.cashDays+' يوم ('+c.oldest+')'):'')+'</small>':'')+'</span></div>';
   if(c.lines.length){
    h+='<div class=c16row><span class=g><b>بضاعة في عهدته</b><small>'+c.lines.map(l=>esc16(l.name)+': '+num16(l.qty)).join(' · ')+'</small></span></div>';
   }else h+='<div class=c16row><span class=g><small>مفيش بضاعة مسجلة في عهدته (لسه ما اتحمّلتش أو خلصت).</small></span></div>';
   if(c.lines.some(l=>l.qty<0))h+='<div class=c16row><span class=g><small class=over>الرقم بالسالب معناها إنه باع أكتر من اللي اتحمّل له — سجّل «تحميل بضاعة» بالباقي عشان العهدة تتظبط.</small></span></div>';
   h+='<div class=c16row>'+
     '<button class="c16b g" onclick="t16cash(\''+r.uid+'\',this.dataset.n)" data-n="'+nm.replace(/"/g,'')+'">💵 استلام نقدية</button>'+
     '<button class="c16b" onclick="t16load(\''+r.uid+'\',this.dataset.n)" data-n="'+nm.replace(/"/g,'')+'">📦 تحميل بضاعة</button>'+
     '<button class="c16b o" onclick="t16ret(\''+r.uid+'\',this.dataset.n)" data-n="'+nm.replace(/"/g,'')+'">↩️ استرجاع</button>'+
     '<button class="c16b o" onclick="go(\'cust:'+r.uid+'\')">📋 تسوية</button>'+
   '</div></div>';
  }
  h+='<p class=r14muted>العهدة بتتحسب من فواتير وتحصيلات المندوب نفسه + الحركات اللي بتسجلها هنا. مفيش أي تعديل في بياناته.</p>';
  return h;
 };

 /* ---------- تسوية يوم ---------- */
 function settlePage(uid){
  if(repMode16())return '<p class=hint>الصفحة دي للأدمن.</p>';
  const rep=((window.r14reps&&r14reps())||[]).find(r=>r.uid===uid)||{};
  const c=calc(uid),S=c.S||{},d=R16.date||today16();
  const acc=id=>(S.accounts||[]).find(a=>a.id==id)||{};
  const inv=(S.invoices||[]).filter(v=>String(v.date)===d);
  const pay=(S.payments||[]).filter(v=>String(v.date)===d);
  const mv=c.mv.filter(m=>String(m.date)===d);
  const invTot=inv.reduce((a,v)=>a+(+v.total||0),0),payTot=pay.reduce((a,v)=>a+(+v.amount||0),0);
  const handed=mv.filter(m=>m.kind==='cash_in').reduce((a,m)=>a+(+m.amount||0),0);
  let h='<div class=noprint><button class=add onclick="go(\'custody\')">رجوع للعهدة</button></div>';
  h+='<h3>تسوية '+esc16(rep.name||'مندوب')+' — '+d+'</h3>';
  h+='<p>التاريخ: <input type=date value="'+d+'" onchange="t16date(this.value)"></p>';
  h+='<div class=cards><div class=card>مبيعات اليوم<b>'+num16(Math.round(invTot))+'</b></div>'+
     '<div class=card>تحصيل اليوم<b>'+num16(Math.round(payTot))+'</b></div>'+
     '<div class=card>سلّم نقدية<b>'+num16(Math.round(handed))+'</b></div></div>';
  h+='<div class=c16><h3>فواتير اليوم ('+inv.length+')</h3>'+
    (inv.map(v=>'<div class=c16row><span class=g>'+esc16(acc(v.account_id).name||'-')+'<small>فاتورة #'+esc16(v.number||'')+'</small></span><b>'+num16(v.total)+'</b></div>').join('')||'<p class=hint>مفيش فواتير</p>')+'</div>';
  h+='<div class=c16><h3>تحصيل اليوم ('+pay.length+')</h3>'+
    (pay.map(v=>'<div class=c16row><span class=g>'+esc16(acc(v.account_id).name||'-')+'<small>'+esc16(v.note||'')+'</small></span><b>'+num16(v.amount)+'</b></div>').join('')||'<p class=hint>مفيش تحصيل</p>')+'</div>';
  h+='<div class=c16><h3>حركة العهدة ('+mv.length+')</h3>'+
    (mv.map(m=>'<div class=c16row><span class=g>'+({load:'📦 تحميل',return:'↩️ استرجاع',cash_in:'💵 استلام نقدية'}[m.kind]||m.kind)+
      (m.product_id?' — '+esc16(prodName(S,m.product_id))+' × '+num16(m.qty):(m.amount?' — '+num16(m.amount)+' جنيه':''))+
      '<small>'+esc16(m.note||'')+'</small></span><button class=x onclick="t16del('+m.id+')">×</button></div>').join('')||'<p class=hint>مفيش حركة</p>')+'</div>';
  h+='<div class=c16><h3>الرصيد بعد التسوية</h3><div class=c16row><span class=g>نقدية معه<b> '+num16(Math.round(c.cash))+' جنيه</b></span></div>'+
    '<div class=c16row><span class=g>بضاعة في عهدته<small>'+(c.lines.map(l=>esc16(l.name)+': '+num16(l.qty)).join(' · ')||'مفيش')+'</small></span></div></div>';
  return h;
 }
 window.t16date=v=>{R16.date=v;render()};
 const _render16=window.render;
 window.render=async function(){
  try{if(window.cloudSignedIn&&!cloudSignedIn())return}catch(e){}
  try{if(typeof cur!=='undefined'&&cur.indexOf('cust:')===0){const u=cur.slice(5);V[cur]=()=>settlePage(u)}}catch(e){}
  return _render16()};
})();
