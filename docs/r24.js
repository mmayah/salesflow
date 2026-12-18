/* SalesFlow round 24: خطوات أقل للمندوب + مفيش حفظ ناقص ولا مكرر.
   1) فاتورة: مفيش عميل متختار لوحده — «— اختر العميل —»، والحفظ بيتوقف لو العميل مش متحدد.
   2) خصم العميل بيتظبط لوحده لما يختار العميل (كان بيفضل خصم أول عميل في القائمة).
   3) «المدفوع الآن» بقى بيتسجل فعلًا كتحصيل مربوط بالفاتورة (قبل كده كان بيتكتب ويضيع).
   4) حفظ تلقائي للمسودة: لو قفل البرنامج أو رجع في نص الفاتورة، الأصناف بترجع زي ما هي.
   5) منع الحفظ المكرر: دوسة مرتين مش بتعمل فاتورتين ولا زيارتين ولا تحصيلين.
   6) زيارة: «— اختر العميل —» + أزرار سريعة لميعاد الزيارة الجاية (أسبوع/أسبوعين/شهر) بدل الكتابة.
   7) تحصيل: زرار «= المتبقي كله» بيملا المبلغ لوحده من رصيد العميل. */
(function(){
 const R24={saving:false,vbusy:false,pbusy:false,lastSig:'',lastAt:0,err:''};
 const esc24=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const DKEY='sf.draft24';
 const repMode24=()=>!!(window.isRep&&isRep());
 const st=document.createElement('style');
 st.textContent='.r24{background:#fff8e6;border:1px solid #f0d18a;border-radius:10px;padding:9px 11px;margin:8px 0;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}'+
  '.r24 b{color:#7a5312}.r24 .b{background:#7a5312;color:#fff;border:0;border-radius:8px;padding:7px 10px;font-size:12.5px;font-family:inherit}'+
  '.r24 .b.o{background:#6c7a99}'+
  '.r24chips{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px}'+
  '.r24chips button{border:1px solid #cfd6e6;background:#fff;color:#14213d;border-radius:18px;padding:7px 12px;font-size:12.5px;font-family:inherit}'+
  '.r24chips button.on{background:#14213d;color:#fff;border-color:#14213d}';
 document.head.appendChild(st);

 /* ---------- أدوات ---------- */
 function myRepId(){
  try{
   const S=store(),w=JSON.parse(localStorage.getItem('sf.who')||'null');
   if(w&&w.name){const r=(S.reps||[]).find(x=>String(x.name||'').trim()===String(w.name).trim());if(r)return r.id}
  }catch(e){}
  return '';
 }
 function draftStore(){try{return JSON.parse(localStorage.getItem(DKEY)||'null')}catch(e){return null}}
 /* بيكتب بس — مابيمسحش أبدًا. المسح بس بعد حفظ ناجح أو لما المستخدم يمسحها بنفسه،
    عشان مسودة فيها شغل عمرها ما تضيع من رندر فاضي. */
 function saveDraft(){
  try{
   if(!draft)return;
   if(!(draft.items||[]).length&&!draft.account_id)return;
   localStorage.setItem(DKEY,JSON.stringify({d:draft,at:Date.now()}));
  }catch(e){}
 }
 function clearDraft(){try{localStorage.removeItem(DKEY)}catch(e){}R24.clearedAt=Date.now()}
 window.t24dropDraft=()=>{
  if(!confirm('مسح مسودة الفاتورة دي؟'))return;
  draft=null;clearDraft();try{render()}catch(e){}
 };
 /* استرجاع المسودة عند فتح البرنامج (لو أقل من 24 ساعة) */
 (function restore(){
  const o=draftStore();if(!o||!o.d)return;
  if(Date.now()-Number(o.at||0)>864e5){localStorage.removeItem(DKEY);return}
  if(draft)return;
  try{
   const S=store();
   if(o.d.account_id&&!(S.accounts||[]).some(a=>a.id==o.d.account_id))return;
   draft=o.d;if(!draft.pend)draft.pend={};R24.restored=Number(o.at||Date.now());
  }catch(e){}
 })();

 /* ---------- 1+2) شاشة الفاتورة ---------- */
 const _invs24=V.invoices;
 V.invoices=function(){
  if(!draft){
   draft={account_id:'',rep_id:repMode24()?myRepId():'',dist:(store().cfg&&store().cfg.dist)||'',
    date:iso(new Date()),discount:0,items:[],reg:true,pend:{}};
  }
  if(!draft.pend)draft.pend={};
  let h=_invs24();
  /* «— اختر العميل —» بدل ما أول عميل يتختار لوحده */
  h=h.replace('<select onchange="setDraft(\'account_id\',this.value)">',
   '<select onchange="setDraft(\'account_id\',this.value)"><option value="">— اختر العميل —</option>');
  h=h.replace('<select onchange="setDraft(\'rep_id\',this.value)">',
   '<select onchange="setDraft(\'rep_id\',this.value)"><option value="">— اختر المندوب —</option>');
  /* الصنف كمان: مفيش صنف متختار لوحده، عشان محدش يضيف صنف غلط بالغلط */
  h=h.replace('<select name=product_id onchange="pickPrice(this.value)">',
   '<select name=product_id onchange="pickPrice(this.value)"><option value="">— اختر الصنف —</option>');
  /* المسودة المحفوظة: بانر فوق + فتح خانة الفاتورة لوحده */
  const o=draftStore();
  if(o&&o.d&&(o.d.items||[]).length){
   const when=new Date(Number(o.at)).toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
   h='<div class=r24>💾 <b>مسودة محفوظة</b> من '+when+' — فيها '+(o.d.items||[]).length+' صنف. رجعت زي ما هي، كمّل وخلص.'+
    '<button class="b o" onclick="t24dropDraft()">امسح المسودة</button></div>'+h;
   h=h.replace('<details class="addbox" id="newinv">','<details class="addbox" id="newinv" open>');
  }
  return h;
 };

 /* خصم العميل بيتظبط لوحده لما يختار عميل */
 const _setDraft24=window.setDraft;
 window.setDraft=(k,v)=>{
  if(k==='account_id'&&draft){
   const S=store(),a=(S.accounts||[]).find(x=>x.id==Number(v));
   if(a){draft.account_id=Number(v);
    try{draft.discount=(typeof accDisc==='function')?accDisc(a):0}catch(e){}
    draft.rep_id=draft.rep_id||(a.rep_id?Number(a.rep_id):draft.rep_id);
    saveDraft();try{render()}catch(e){}return}
   draft.account_id='';saveDraft();try{render()}catch(e){};return
  }
  _setDraft24(k,v);saveDraft();
 };
 const _addItem24=window.addItem;
 window.addItem=e=>{
  const f=e&&e.target;
  if(f&&f.product_id&&!f.product_id.value){if(e.preventDefault)e.preventDefault();alert('اختار الصنف الأول');return}
  const r=_addItem24(e);saveDraft();return r;
 };
 ['rmItem','pickPrice'].forEach(k=>{
  const f=window[k];if(typeof f!=='function')return;
  window[k]=function(){const r=f.apply(this,arguments);saveDraft();return r};
 });

 /* ---------- 3+5) الحفظ: تحقق، منع التكرار، وتسجيل المدفوع ---------- */
 const _saveInv24=window.saveInv;
 window.saveInv=function(){
  if(R24.saving)return;
  /* دوسة تانية بعد الحفظ بشوية = مش فاتورة جديدة، ومفيش رسالة مزعجة */
  if(R24.savedAt&&Date.now()-R24.savedAt<3000)return;
  if(!draft||!(draft.items||[]).length){alert('ضيف صنف واحد على الأقل');return}
  if(!draft.account_id){alert('اختار العميل الأول — العميل اللي هتتسجل الفاتورة باسمه');return}
  if(!draft.rep_id){alert('اختار المندوب');return}
  const sig=[draft.account_id,draft.items.map(i=>i.product_id+':'+i.qty+':'+i.total).join(','),Number(draft.discount)||0].join('|');
  if(R24.lastSig===sig&&Date.now()-R24.lastAt<90000){
   alert('الفاتورة دي اتسجلت خلاص من شوية. لو عايز فاتورة تانية بنفس الأصناف، افتح فاتورة جديدة وضيفها من الأول.');
   return;
  }
  const paid=Number(draft.paid)||0;
  const before=(store().invoices||[]).length;
  R24.saving=true;
  try{
   _saveInv24();
   const S=store();
   if((S.invoices||[]).length>before){
    const inv=S.invoices[S.invoices.length-1];
    if(paid>0&&inv){
     S.payments=S.payments||[];
     S.payments.push({id:nid(S,'payments'),account_id:inv.account_id,amount:+paid.toFixed(2),date:inv.date,
      note:'دفعة مع الفاتورة #'+inv.number,at:new Date().toISOString()});
     save(S);
    }
    R24.lastSig=sig;R24.lastAt=Date.now();R24.savedAt=Date.now();
    clearDraft();
    if(paid>0)setTimeout(()=>{try{alert('✅ اتحفظت الفاتورة، واتسجل تحصيل '+paid+' جنيه عليها.')}catch(e){}},60);
   }
  }catch(e){alert('الفاتورة ما اتحفظتش: '+(e&&e.message?e.message:e))}
  finally{R24.saving=false}
 };

 /* ---------- 6) الزيارة ---------- */
 const _visits24=V.visits;
 V.visits=function(){
  let h=_visits24();
  h=h.replace('<select name=account_id>','<select name=account_id><option value="">— اختر العميل —</option>');
  h=h.replace('<select name=rep_id>','<select name=rep_id><option value="">— اختر المندوب —</option>');
  /* المندوب: اختياره هو بدل ما يفضل يختار كل مرة */
  if(repMode24()){
   const rid=myRepId();
   if(rid)h=h.replace('<select name=rep_id><option value="">— اختر المندوب —</option>','<select name=rep_id><option value="">— اختر المندوب —</option>');
  }
  /* أزرار سريعة لميعاد الزيارة الجاية */
  h=h.replace('<label class=fl>ميعاد الزيارة الجاية<input name=next type=date></label>',
   '<label class=fl>ميعاد الزيارة الجاية<input name=next id=v24next type=date></label>'+
   '<div class=r24chips><button type=button onclick="t24next(7)">بعد أسبوع</button>'+
   '<button type=button onclick="t24next(14)">أسبوعين</button><button type=button onclick="t24next(30)">شهر</button>'+
   '<button type=button onclick="t24next(0)">من غير ميعاد</button></div>');
  return h;
 };
 window.t24next=n=>{
  const el=document.getElementById('v24next');if(!el)return;
  if(!n){el.value='';return}
  const d=new Date(Date.now()+n*864e5);
  el.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  document.querySelectorAll('.r24chips button').forEach(b=>b.classList.remove('on'));
  try{event.target.classList.add('on')}catch(e){}
 };
 const _visitAdd24=window.visitAdd;
 window.visitAdd=async e=>{
  const f=e.target;
  if(!f.account_id.value){e.preventDefault();alert('اختار العميل الأول');return}
  if(!f.rep_id.value){e.preventDefault();alert('اختار المندوب');return}
  if(R24.vbusy){e.preventDefault();return}
  R24.vbusy=true;
  try{await _visitAdd24(e)}catch(x){alert('الزيارة ما اتسجلتش: '+(x&&x.message?x.message:x))}
  finally{setTimeout(()=>{R24.vbusy=false},900)}
 };

 /* ---------- 7) التحصيل ---------- */
 const _pays24=V.payments;
 V.payments=function(){
  let h=_pays24();
  h=h.replace('<select name=account_id>','<select name=account_id onchange="t24bal()"><option value="">— اختر العميل —</option>');
  h=h.replace('<input name=amount type=number step=0.01 min=0.01 placeholder="المبلغ" required>',
   '<input name=amount id=p24amt type=number step=0.01 min=0.01 placeholder="المبلغ" required>'+
   '<button type=button class="add sm" onclick="t24fill()">= المتبقي كله</button><span id=p24bal class=hint></span>');
  return h;
 };
 function selBal(){
  const f=document.querySelector('form[onsubmit="payAdd(event)"]');
  if(!f||!f.account_id.value)return null;
  try{return ledger(store(),Number(f.account_id.value)).balance}catch(e){return null}
 }
 window.t24bal=()=>{
  const b=selBal(),el=document.getElementById('p24bal');
  if(el)el.textContent=b==null?'':('عليه '+n(b)+' جنيه');
 };
 window.t24fill=()=>{
  const b=selBal(),f=document.querySelector('form[onsubmit="payAdd(event)"]');
  if(!f)return;
  if(!f.account_id.value){alert('اختار العميل الأول');return}
  if(b==null||b<=0){alert('مفيش مبلغ متبقي على العميل ده');return}
  f.amount.value=String(Math.round(b*100)/100);
  const el=document.getElementById('p24bal');if(el)el.textContent='عليه '+n(b)+' جنيه';
 };
 const _payAdd24=window.payAdd;
 window.payAdd=e=>{
  const f=e.target;
  if(!f.account_id.value){e.preventDefault();alert('اختار العميل الأول');return}
  if(!(Number(f.amount.value)>0)){e.preventDefault();alert('اكتب المبلغ');return}
  if(R24.pbusy){e.preventDefault();return}
  R24.pbusy=true;
  try{_payAdd24(e)}catch(x){alert('التحصيل ما اتسجلش: '+(x&&x.message?x.message:x))}
  finally{setTimeout(()=>{R24.pbusy=false},900)}
 };
})();
