/* SalesFlow round 20: كارت العميل.
   شاشة واحدة لكل عميل: رصيده والمتأخر عليه، آخر زيارة وآخر فاتورة وآخر تحصيل، الأصناف اللي
   بيشتريها بآخر سعر، وملاحظة حرة، وزرارات سريعة (زيارة/فاتورة/تحصيل/واتساب/خريطة/كشف).
   كلها قراءة من بيانات التطبيق نفسه + تعديل الملاحظة بس. مفيش أي تغيير في شكل البيانات. */
(function(){
 const esc20=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const num20=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:2});
 const st=document.createElement('style');
 st.textContent='.c20{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:12px;margin:10px 0}'+
  '.c20 h3{margin:0 0 4px;font-size:16px}'+
  '.c20 .sub{color:#5a6478;font-size:12px;line-height:1.7}'+
  '.c20 .acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}'+
  '.c20 .acts button,.c20 .acts a{border:0;border-radius:9px;padding:9px 11px;font-size:13px;font-family:inherit;background:#14213d;color:#fff;text-decoration:none;cursor:pointer}'+
  '.c20 .acts .g{background:#0f9d58}.c20 .acts .o{background:#6c7a99}'+
  '.c20 .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}'+
  '.c20 .bx{background:#f7f9fc;border-radius:10px;padding:8px}'+
  '.c20 .bx b{display:block;font-size:17px}.c20 .bx small{color:#5a6478;font-size:11.5px}'+
  '.c20 .ln{display:flex;justify-content:space-between;gap:8px;padding:6px 2px;border-bottom:1px solid #eef1f7;font-size:13px}'+
  '.c20 .ln:last-child{border-bottom:0}.c20 .ln small{color:#5a6478;font-size:11.5px}'+
  '.c20 textarea{width:100%;box-sizing:border-box;padding:8px;border:1px solid #cfd6e6;border-radius:8px;font-family:inherit;font-size:13px}';
 document.head.appendChild(st);
 const day20=()=>iso(new Date());
 function cardPage(id){
  const S=store(),a=(S.accounts||[]).find(x=>x.id==id);
  if(!a)return '<p class=hint>العميل مش موجود.</p>';
  let L={balance:0,owed:0,paid:0,ret:0,overdue:[]};try{L=ledger(S,id)}catch(e){}
  const invs=(S.invoices||[]).filter(v=>v.account_id==id).sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const pays=(S.payments||[]).filter(v=>v.account_id==id).sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const vis=(S.visits||[]).filter(v=>v.account_id==id).sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const openVis=vis.filter(v=>!v.done&&v.next).sort((x,y)=>String(x.next).localeCompare(String(y.next)))[0];
  const od=L.overdue.reduce((x,r)=>x+r.rem,0);
  const bought={};
  invs.forEach(v=>(v.items||[]).forEach(it=>{const b=bought[it.product_id]=bought[it.product_id]||{qty:0,last:0,date:''};
   b.qty+=Number(it.qty)||0;if(!b.date||String(v.date)>b.date){b.date=String(v.date);b.last=Number(it.price)||0}}));
  const pname=pid=>((S.products||[]).find(p=>p.id==pid)||{}).name||('صنف '+pid);
  const lastInv=invs[0],lastPay=pays[0],lastVis=vis[0];
  let h='<div class=noprint><button class=add onclick="go(\'accounts\')">رجوع للعملاء</button></div>';
  h+='<div class=c20><h3>'+esc20(a.name)+'</h3>'+
   '<div class=sub>'+esc20(TY[a.type]||a.type||'')+(a.city?' · '+esc20(a.city):'')+(a.contact?' · '+esc20(a.contact):'')+(a.phone?' · <span dir=ltr>'+esc20(a.phone)+'</span>':'')+'</div>'+
   '<div class=acts>'+
    '<button class=g onclick="t13inv('+id+')">🧾 فاتورة</button>'+
    '<button class=g onclick="t13pay('+id+')">💵 تحصيل</button>'+
    '<button onclick="t20visit('+id+')">🚶 زيارة</button>'+
    (a.phone?'<button class=o onclick="t20wa('+id+')">واتساب</button>':'')+
    (a.lat?'<a class=o href="'+mapUrl(a.lat,a.lng)+'" target=_blank rel=noopener>📍 خريطة</a>':'')+
    '<button class=o onclick="stmtAcc='+id+';go(\'statement\')">كشف حساب</button>'+
   '</div>'+
   '<div class=grid>'+
    '<div class=bx><b>'+num20(Math.round(L.balance))+'</b><small>المتبقي عليه (جنيه)</small></div>'+
    '<div class=bx><b class="'+(od?'over':'')+'">'+num20(Math.round(od))+'</b><small>متأخر</small></div>'+
    '<div class=bx><b>'+num20(Math.round(L.owed))+'</b><small>إجمالي الفواتير</small></div>'+
    '<div class=bx><b>'+num20(Math.round(L.paid))+'</b><small>إجمالي المدفوع</small></div>'+
   '</div></div>';
  h+='<div class=c20><h3>آخر الحركة</h3>'+
   '<div class=ln><span>آخر فاتورة</span><span>'+(lastInv?('#'+esc20(lastInv.number)+' · '+fdate(lastInv.date)+' · '+num20(lastInv.total)):'—')+'</span></div>'+
   '<div class=ln><span>آخر تحصيل</span><span>'+(lastPay?(fdate(lastPay.date)+' · '+num20(lastPay.amount)):'—')+'</span></div>'+
   '<div class=ln><span>آخر زيارة</span><span>'+(lastVis?(fdate(lastVis.date)+' · '+esc20(PURP[lastVis.purpose]||'')):'مفيش زيارة مسجلة')+'</span></div>'+
   '<div class=ln><span>الزيارة الجاية</span><span>'+(openVis?fdate(openVis.next):'مش محددة')+'</span></div>'+
   '</div>';
  if(Object.keys(bought).length){
   h+='<div class=c20><h3>الأصناف اللي بيشتريها</h3>'+
    Object.keys(bought).map(pid=>{const b=bought[pid];
     return '<div class=ln><span>'+esc20(pname(pid))+'<small> · آخر مرة '+fdate(b.date)+'</small></span><span>'+num20(b.qty)+' وحدة · '+num20(b.last)+'</span></div>'}).join('')+'</div>';
  }
  h+='<div class=c20><h3>الزيارات ('+vis.length+')</h3>'+
   (vis.slice(0,6).map(v=>'<div class=ln><span>'+fdate(v.date)+'<small> · '+esc20(PURP[v.purpose]||'')+(v.note?' — '+esc20(String(v.note).slice(0,60)):'')+'</small></span><span>'+(v.next?('الجاية '+fdate(v.next)):'')+'</span></div>').join('')||'<p class=hint>مفيش زيارات</p>')+'</div>';
  h+='<div class=c20><h3>ملاحظة</h3><textarea id=note20 rows=2 onchange="t20note('+id+',this.value)">'+esc20(a.notes||'')+'</textarea>'+
   '<p class=hint>الملاحظة بتتحفظ لوحدها لما تخرج من الخانة.</p></div>';
  return h;
 }
 window.t20note=(id,v)=>{const s=store(),a=(s.accounts||[]).find(x=>x.id==id);if(!a)return;a.notes=String(v||'').slice(0,300);save(s);};
 window.t20visit=id=>{try{go('visits');setTimeout(()=>{const f=document.querySelector('form[onsubmit="visitAdd(event)"]');if(f&&f.account_id)f.account_id.value=id;window.scrollTo(0,0)},350)}catch(e){}};
 window.t20wa=id=>{const S=store(),a=(S.accounts||[]).find(x=>x.id==id)||{},c=S.cfg||{};
  const t='مساء الخير'+(a.contact?' '+a.contact:'')+'،\nمعك '+(c.dist||'')+' من '+(c.company_ar||'')+'.\nحابب أعدي عليك قريب — إمتى يناسبك؟';
  window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};
 /* ربط الكارت بقايمة العملاء */
 if(typeof V!=='undefined'&&V.accounts){const _a20=V.accounts;V.accounts=function(){let h=_a20();
  h=h.replace(/<button class=x onclick="del\('accounts',(\d+)\)">/g,(m,id)=>'<button class="add sm" onclick="go(\'acc:'+id+'\')">كارت</button>'+m);
  try{for(const a of (store().accounts||[])){const nm=String(a.name||'');if(!nm)continue;
   const key='<tr><td>'+nm+'</td>';
   if(h.indexOf(key)>=0)h=h.replace(key,'<tr><td><a href="#" onclick="go(\'acc:'+a.id+'\');return false" style="color:#14213d;font-weight:700;text-decoration:none">'+nm+'</a></td>')}}catch(e){}
  return h}};
 const _r20=window.render;
 window.render=async function(){
  try{if(typeof cur!=='undefined'&&cur.indexOf('acc:')===0){const id=cur.slice(4);V[cur]=()=>cardPage(id)}}catch(e){}
  return _r20();
 };
})();
