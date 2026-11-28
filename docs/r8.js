/* SalesFlow round 8: السجل التجاري والبطاقة الضريبية ثابتين على كل فاتورة.
   القيم دي بتتملى تلقائي لو فاضية (أدمن أو مندوب)، والمندوب مايقدرش يعدلها (الإعدادات عنده مقفولة من r6). */
(function(){
 const FIX={company_ar:'جامافارم',company_en:'GAMA PHARM',cr:'98164',tax:'750-861-574'};
 function fixFixed(){
  let s;try{s=store()}catch(e){return}
  if(!s||!s.cfg)return;
  let ch=false;
  for(const k in FIX){if(!String(s.cfg[k]==null?'':s.cfg[k]).trim()){s.cfg[k]=FIX[k];ch=true}}
  if(ch)save(s)}
 window.fixFixedCfg=fixFixed;
 const _inv=V.inv;V.inv=function(id){fixFixed();return _inv.call(V,id)};
 const _set=V.settings;V.settings=function(){fixFixed();return _set.apply(V,arguments)};
 const _stmt=V.statement;if(_stmt)V.statement=function(){fixFixed();return _stmt.apply(V,arguments)};
 const _sc=window.saveCfg;
 window.saveCfg=function(e){
  if(window.isRep&&isRep()){if(e&&e.preventDefault)e.preventDefault();return window.denyRep?denyRep():false}
  const r=_sc(e);fixFixed();return r};
 /* بيتنفذ بعد ما السحابة تحمّل */
 setTimeout(fixFixed,2500);
})();

/* ===== الفاتورة > التحصيل > كشف الحساب: حالة واضحة ومكان واحد للدفع ===== */
(function(){
 const e8=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const st=document.createElement('style');
 st.textContent='.stb{display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:700;margin:2px 4px;color:#fff}.st-paid{background:#2e7d32}.st-part{background:#e08a00}.st-unpaid{background:#c62828}.st-late{background:#7b1fa2}'+
 '.payp{background:#f4f7fc;border:1px solid #c9d3e6;border-radius:10px;padding:10px;margin:10px 0}.payp h3{margin:0 0 6px}.payp .pg{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.payp .pg div{flex:1;min-width:90px;background:#fff;border-radius:8px;padding:6px;text-align:center;font-size:13px}.payp .pg b{display:block;font-size:16px}.payp form{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.payp form input{flex:1;min-width:110px}.flowguide{background:#fff8e1;border:1px solid #f0d58a;border-radius:10px;padding:8px 10px;margin:8px 0;font-size:13px;line-height:1.8}';
 document.head.appendChild(st);
 function info(S,v){
  const L=ledger(S,v.account_id),r=L.rows.find(x=>x.v.id==v.id)||{paid:0,rem:v.total,due:v.date};
  const T0=TODAY(),late=r.rem>0.005&&r.due<T0;
  let k='unpaid',t='غير مدفوعة';
  if(r.rem<=0.005){k='paid';t='مدفوعة'}else if(r.paid>0.005){k='part';t='مدفوعة جزئيًا'}
  if(late){k='late';t+=' - متأخرة'}
  return{L,r,k,t,late}}
 window.invStatusInfo=info;
 /* صفحة الفاتورة: لوحة الدفع */
 const _v=V.inv;
 V.inv=function(id){
  const h=_v.call(V,id),S=store(),v=S.invoices.find(x=>x.id==id);
  if(!v||typeof h!=='string')return h;
  const i=info(S,v),a=S.accounts.find(x=>x.id==v.account_id)||{};
  const form=i.r.rem>0.005?`<form onsubmit="payAdd(event)"><input type=hidden name=account_id value="${v.account_id}"><label class=fl>المبلغ<input name=amount type=number step=0.01 min=0.01 value="${i.r.rem}" required></label><label class=fl>التاريخ<input name=date type=date value="${TODAY()}"></label><label class=fl>ملاحظة<input name=note placeholder="رقم الإيصال.."></label><button class=add>تسجيل دفعة</button></form><p class=hint>المبلغ المقترح هو المتبقي. اكتب أقل منه لو العميل دفع جزء. الدفعات بتتوزع على أقدم فاتورة الأول.</p>`:'<p class=hint>الفاتورة دي اتسددت بالكامل ✅</p>';
  const panel=`<div class="payp noprint"><h3>الدفع والحالة <span class="stb st-${i.k}">${i.t}</span></h3><div class=pg><div>إجمالي الفاتورة<b>${n(v.total)}</b></div><div>المدفوع<b>${n(i.r.paid)}</b></div><div>المتبقي<b>${n(i.r.rem)}</b></div><div>الاستحقاق<b>${fdate(i.r.due)}</b></div></div>${form}<button class="add grey sm" onclick="openAlert('statement',${v.account_id})">كشف حساب ${e8(a.name||'العميل')}</button></div>`;
  return h.replace('<div class=inv>',panel+'<div class=inv>')};
 /* قائمة الفواتير: حالة + زر تحصيل (بعد الرسم) */
 function decorate(){
  if(typeof cur==='undefined')return;
  const app=document.getElementById('app');if(!app)return;
  if(cur==='invoices'&&!app.querySelector('.flowguide')){
   const S=store();
   app.querySelectorAll('.invrow').forEach(row=>{
    const b=row.querySelector('button[onclick*="inv-"]');if(!b)return;
    const m=/inv-(\d+)/.exec(b.getAttribute('onclick'));if(!m)return;
    const v=S.invoices.find(x=>x.id==m[1]);if(!v)return;
    const i=info(S,v),sp=row.querySelector('.m');
    if(sp)sp.insertAdjacentHTML('beforeend',`<br><span class="stb st-${i.k}">${i.t}</span>${i.r.rem>0.005?`<small>المتبقي ${n(i.r.rem)}</small>`:''}`);
    if(i.r.rem>0.005)b.insertAdjacentHTML('beforebegin',`<button class="add sm" onclick="go('inv-${v.id}')" style="background:#2e7d32">💰 تحصيل</button> `);
    b.textContent='عرض/طباعة'});
   app.insertAdjacentHTML('afterbegin','<div class=flowguide><b>ازاي الشغل ماشي:</b><br>١) اعمل الفاتورة هنا (فاتورة جديدة تحت).<br>٢) لما العميل يدفع: افتح الفاتورة واضغط "تسجيل دفعة" (أو زر 💰 تحصيل).<br>٣) الفاتورة بتتقفل لوحدها لما تتسدد، وحالتها بتظهر: غير مدفوعة / مدفوعة جزئيًا / مدفوعة.<br>٤) كشف الحساب الكامل للعميل للطباعة من تاب "كشف حساب العميل".</div>')}}
 const _r=window.render;
 window.render=async function(){const r=await _r.apply(this,arguments);try{decorate()}catch(e){console.warn(e)}return r};
 /* صفحة التحصيل */
 const _p=V.payments;
 V.payments=function(){const h=_p.call(V);return typeof h==='string'?h.replace('<h3>تسجيل تحصيل</h3>','<h3>تسجيل تحصيل</h3><p class=hint>اختار العميل واكتب المبلغ. الدفعة بتتخصم من أقدم فاتورة مفتوحة الأول، وحالة كل فاتورة بتتحدث لوحدها. تقدر كمان تسجل من صفحة الفاتورة نفسها.</p>'):h};
 const _pa=window.payAdd;
 window.payAdd=function(e){
  try{const f=Object.fromEntries(new FormData(e.target)),S=store(),a=Number(f.amount)||0,L=ledger(S,Number(f.account_id));
   if(a>L.balance+0.005&&!confirm('المبلغ ('+n(a)+') أكبر من المتبقي على العميل ('+n(L.balance)+'). تسجله كرصيد دائن للعميل؟')){e.preventDefault();return}}catch(x){}
  return _pa(e)};
 /* كشف الحساب: دفع سريع + السجل والبطاقة + إجمالي */
 const _s=V.statement;
 V.statement=function(){
  window.fixFixedCfg();
  try{const S0=store();if(!stmtAcc||!S0.accounts.find(x=>x.id==stmtAcc)){const w=S0.accounts.find(x=>ledger(S0,x.id).invs.length);if(w)stmtAcc=w.id}}catch(e){}
  let h=_s.call(V);if(typeof h!=='string'||h.indexOf('inv-ttl')<0)return h;
  const S=store(),c=S.cfg||{},L=ledger(S,stmtAcc);
  h=h.replace('</div></div><div class=inv-ttl>كشف حساب','</div><div>س . ج : <span dir=ltr>'+e8(c.cr)+'</span></div><div>ب ض : <span dir=ltr>'+e8(c.tax)+'</span></div></div><div class=inv-ttl>كشف حساب');
  const qp=L.balance>0.005?`<div class="payp noprint"><h3>تسجيل دفعة من العميل ده</h3><form onsubmit="payAdd(event)"><input type=hidden name=account_id value="${stmtAcc}"><label class=fl>المبلغ<input name=amount type=number step=0.01 min=0.01 value="${L.balance}" required></label><label class=fl>التاريخ<input name=date type=date value="${TODAY()}"></label><label class=fl>ملاحظة<input name=note placeholder="رقم الإيصال.."></label><button class=add>تسجيل دفعة</button></form></div>`:'<div class="payp noprint"><p class=hint>مفيش مبلغ متبقي على العميل ده ✅</p></div>';
  h=h.replace('<div class=inv-top>',qp+'<div class=inv-top>');
  return h.replace('<h3>الفواتير</h3>','<h3>الفواتير (مفتوحة ومسددة)</h3>')+`<div class=inv-tot><div class=grand><span>الرصيد المستحق على العميل :</span><b>${n(L.balance)} جنيه</b></div></div>`};
 /* ترتيب وأسماء التابات: الفاتورة > التحصيل > الكشف جنب بعض */
 const ORD=['dash','team','invoices','payments','statement','accounts','quote','visits','map','today','alerts','dormant','returns','products','stock','purchases','sales','report','targets','pipeline','followups','reps','settings'];
 const old=Object.assign({},tabs);for(const k in tabs)delete tabs[k];
 ORD.forEach(k=>{if(old[k]!=null)tabs[k]=old[k]});for(const k in old)if(tabs[k]==null)tabs[k]=old[k];
 tabs.invoices='الفواتير';tabs.payments='تحصيل ودفعات';tabs.statement='كشف حساب العميل';
})();

/* ===== قائمة مجمّعة: 6 أقسام + تابات فرعية صغيرة ===== */
(function(){
 const GR=[
  ['الرئيسية',['dash','today','alerts']],
  ['المبيعات',['invoices','payments','statement','quote','returns','sales','pipeline']],
  ['العملاء',['accounts','visits','map','dormant','followups']],
  ['المخزون',['products','stock','purchases']],
  ['الإدارة',['team','report','targets','reps']],
  ['الإعدادات',['settings']]];
 const st=document.createElement('style');
 st.textContent='#nav{display:block!important;overflow:visible!important;white-space:normal!important}#nav .ng{display:flex;gap:4px;width:100%}#nav .ng button{flex:1 1 0;min-width:0;font-size:12.5px;padding:7px 1px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#nav .ns{display:flex;gap:4px;overflow-x:auto;white-space:nowrap;margin-top:6px;padding-bottom:2px}#nav .ns button{flex:none;font-size:13px;padding:5px 10px;background:rgba(255,255,255,.08)}#nav .ns{scrollbar-width:none}#nav .ns::-webkit-scrollbar{display:none}#nav .ns button.on{background:#fca311;color:#14213d}';
 document.head.appendChild(st);
 const keyOf=c=>/^inv-/.test(c)?'invoices':/^rep:/.test(c)?'reps':c;
 window.nav=function(){
  const rep=window.isRep&&isRep(),hid=(typeof REPHIDE!=='undefined')?REPHIDE:{};
  const used={};
  const gs=GR.map(g=>{const ks=g[1].filter(k=>tabs[k]!=null&&!(rep&&hid[k]));ks.forEach(k=>used[k]=1);return[g[0],ks]});
  const rest=Object.keys(tabs).filter(k=>!used[k]&&!(rep&&hid[k]));
  if(rest.length){const ad=gs.find(g=>g[0].indexOf('الإدارة')>=0);ad[1]=ad[1].concat(rest)}
  const vis=gs.filter(g=>g[1].length),ck=keyOf(cur);
  const act=vis.find(g=>g[1].indexOf(ck)>=0)||vis[0];
  const a=document.getElementById('nav');if(!a)return;
  a.innerHTML='<div class=ng>'+vis.map(g=>`<button class="${g===act?'on':''}" onclick="go('${g[1].indexOf(ck)>=0?cur:g[1][0]}')">${g[0]}</button>`).join('')+'</div>'+
   (act&&act[1].length>1?'<div class=ns>'+act[1].map(k=>`<button class="${k===ck?'on':''}" onclick="go('${k}')">${tabs[k]}</button>`).join('')+'</div>':'')};
})();
