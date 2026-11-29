/* بيتبول كريم — مبيعات منتج واحد: استوك + عملاء + فواتير */
const KEY='petbol.v1';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=x=>Number(x||0).toLocaleString('en-US');
const TODAY=()=>new Date().toISOString().slice(0,10);
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const dstr=d=>d+' يوم';
function nid(s,k){s._id[k]=(s._id[k]||0)+1;return s._id[k]}
function emptyState(){return{_id:{},customers:[],invoices:[],payments:[],moves:[],
 cfg:{pname:'بيتبول كريم',price:60,company_ar:'جامافارم',company_en:'GAMA PHARM',cr:'98164',tax:'750-861-574',address:'',dist:'محمد نصر',invno:1,terms:30,lowstock:20,logo:''}}}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=emptyState();localStorage.setItem(KEY,JSON.stringify(s))}
 for(const t of['customers','invoices','payments','moves'])if(!s[t])s[t]=[];
 if(!s._id)s._id={};if(!s.cfg)s.cfg=emptyState().cfg;
 /* قيم الفاتورة الثابتة من النسخة القديمة: تتعبّي لو فاضية بس */
 const D=emptyState().cfg;for(const k of['company_ar','company_en','cr','tax','dist'])if(!s.cfg[k])s.cfg[k]=D[k];
 return s}
const save=s=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('petbol.v1.mt',String(Date.now()));localStorage.setItem('petbol.v1.dirty','1');if(window.cloudPush)cloudPush()};
const custById=(s,id)=>(s.customers||[]).find(a=>a.id===id);
/* كشف حساب عميل */
function ledger(s,accId){const invs=(s.invoices||[]).filter(v=>v.customer_id===accId).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const pays=(s.payments||[]).filter(p=>p.customer_id===accId);
 const owed=invs.reduce((t,v)=>t+v.total,0),paid=pays.reduce((t,p)=>t+p.amount,0)+invs.reduce((t,v)=>t+(+v.paid||0),0);
 return{invs,pays,owed,paid,balance:owed-paid}}
/* الاستوك الحالي = الوارد - المباع (المرتجع وارد سالب) */
function onHand(s){const inn=(s.moves||[]).reduce((t,m)=>t+(+m.qty||0),0);
 const sold=(s.invoices||[]).reduce((t,v)=>t+(+v.qty||0),0);
 return inn-sold}
const bar=pct=>pct==null?'-':'<div class=bar><i class="'+(pct<50?'low':pct<90?'mid':'')+'" style="width:'+Math.min(100,pct)+'%"></i></div><small>'+pct+'%</small>';
const waPhone=p=>{p=String(p||'').replace(/\D/g,'');if(p.startsWith('0'))p='2'+p;return p};

/* ===== القوالب ===== */
const TABS={new:'فاتورة جديدة',invoices:'الفواتير',cust:'العملاء',stock:'المخزن',settings:'الإعدادات'};
let route='new',stmtAcc=null,draft=null;
function go(r){route=r;render()}
async function render(){const nav=document.getElementById('nav');
 nav.innerHTML=Object.entries(TABS).map(([k,v])=>'<button class="'+(route===k||(route.startsWith(k+'-'))?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 const V={new:VNew,invoices:VInv,cust:VCust,stock:VStock,settings:VSettings};
 let h;
 if(route.startsWith('inv-'))h=VInvOne(+route.slice(4));
 else if(route==='stmt')h=VStmt();
 else h=(V[route]||VNew)();
 document.getElementById('app').innerHTML=h}

/* ===== فاتورة جديدة ===== */
function VNew(){const s=store(),c=s.cfg;
 if(!draft)draft={customer_id:(s.customers[0]||{}).id||'',date:TODAY(),qty:1,price:c.price,expiry:'',batch:'',discount:0,terms:c.terms,paid:'',note:''};
 if(draft.customer_id&&!(s.customers||[]).find(a=>a.id===draft.customer_id))draft.customer_id=(s.customers[0]||{}).id||'';
 const d=draft,sub=(+d.qty||0)*(+d.price||0),disc=Math.round(sub*(+d.discount||0))/100,tot=sub-disc;
 const oh=onHand(s);
 const opts=(s.customers||[]).map(a=>'<option value="'+a.id+'" '+(a.id==d.customer_id?'selected':'')+'>'+esc(a.name)+'</option>').join('');
 let h='<div class=wlcm>🧾 فاتورة جديدة <small>· '+esc(c.pname)+' — المتاح في المخزن: <b>'+n(oh)+'</b></small></div>';
 if(!(s.customers||[]).length)h+='<p class=hint>ضيف عميل الأول من تبويب «العملاء».</p>';
 h+='<form onsubmit="return false">'
 +'<select onchange="setDraft(\'customer_id\',this.value)">'+opts+'</select>'
 +'<input type=date value="'+d.date+'" onchange="setDraft(\'date\',this.value)">'
 +'<label class=fl>العدد<input type=number min=1 step=1 value="'+d.qty+'" oninput="setDraft(\'qty\',this.value)"></label>'
 +'<label class=fl>سعر القطعة<input type=number step=0.01 min=0 value="'+d.price+'" oninput="setDraft(\'price\',this.value)"></label>'
 +'<label class=fl>الصلاحية<input name=x type=month value="'+d.expiry+'" onchange="setDraft(\'expiry\',this.value)"></label>'
 +'<label class=fl>التشغيلة<input type=text value="'+esc(d.batch)+'" oninput="setDraft(\'batch\',this.value)"></label>'
 +'<label class=fl>الخصم %<input type=number step=0.01 min=0 max=100 value="'+d.discount+'" oninput="setDraft(\'discount\',this.value)"></label>'
 +'<label class=fl>مدة السداد (يوم)<input type=number min=0 value="'+(d.terms==null?30:d.terms)+'" onchange="setDraft(\'terms\',this.value)"></label>'
 +'<label class=fl>المدفوع الآن (اختياري)<input type=number step=0.01 min=0 value="'+d.paid+'" oninput="setDraft(\'paid\',this.value)"></label>'
 +'<input placeholder="ملاحظة (اختياري)" value="'+esc(d.note||'')+'" oninput="setDraft(\'note\',this.value)">'
 +'</form>'
 +'<div class=panel><div>الإجمالي قبل الخصم: <b>'+n(sub)+'</b></div><div>الخصم ('+n(d.discount)+'%): <b>'+n(disc)+'</b></div><div>إجمالي الفاتورة: <b>'+n(tot)+'</b> جنيه</div></div>'
 +'<button class="add t13big" onclick="saveInv()">💾 حفظ الفاتورة وطباعتها</button>';
 if(oh<(+d.qty||0))h+='<p class=over>⚠ المتاح في المخزن '+n(oh)+' بس — هتحفظ بالسالب. ضيف وارد من «المخزن».</p>';
 return h}
window.setDraft=(k,v)=>{draft=draft||{};draft[k]=(k==='qty'||k==='price'||k==='discount'||k==='customer_id'||k==='paid')?(v===''?'':+v):v;
 if(k==='customer_id'){const a=custById(store(),+v);if(a&&a.discount)draft.discount=a.discount}
 if(k!=='note'&&k!=='batch')render();};
window.saveInv=()=>{const s=store(),c=s.cfg,d=draft;
 if(!d||!d.customer_id)return alert('اختار العميل');
 if(!(+d.qty>0))return alert('اكتب العدد');
 const sub=(+d.qty)*(+d.price||0),disc=Math.round(sub*(+d.discount||0))/100;
 const v={id:nid(s,'invoices'),number:String(c.invno||1),date:d.date||TODAY(),customer_id:+d.customer_id,
  qty:+d.qty,price:+d.price||0,expiry:d.expiry||'',batch:d.batch||'',discount:+d.discount||0,
  subtotal:sub,total:sub-disc,terms:d.terms!=null?+d.terms:null,paid:+d.paid||0,note:d.note||''};
 s.invoices.push(v);s.cfg.invno=(+c.invno||1)+1;save(s);
 const keep=d.customer_id;draft=null;stmtAcc=keep;go('inv-'+v.id)};
window.newInvoice=()=>{draft=null;go('new')};

/* ===== الفواتير ===== */
function VInv(){const s=store();const list=(s.invoices||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 let h='<button class="add t13big" onclick="newInvoice()">🧾 فاتورة جديدة</button><h3>الفواتير ('+list.length+')</h3>';
 h+=list.map(v=>{const a=custById(s,v.customer_id)||{};
  return '<div class=invrow><span class=no>'+esc(v.number)+'</span><span class=m><b>'+esc(a.name||'(عميل محذوف)')+'</b><br><small>'+fdate(v.date)+' · '+n(v.qty)+' قطعة</small></span><b>'+n(v.total)+'</b><button class="add sm" onclick="go(\'inv-'+v.id+'\')">عرض</button><button class=x onclick="delInv('+v.id+')">×</button></div>'}).join('')||'<p class=hint>لسه مفيش فواتير</p>';
 return h}
window.delInv=id=>{const s=store();if(!confirm('حذف الفاتورة؟ (العدد بيرجع للمخزن تلقائي)'))return;
 s.invoices=s.invoices.filter(v=>v.id!==id);save(s);render()};
function VInvOne(id){const s=store(),c=s.cfg,v=(s.invoices||[]).find(x=>x.id===id);
 if(!v)return '<p class=hint>الفاتورة مش موجودة.</p>';
 const a=custById(s,v.customer_id)||{};
 const L=ledger(s,v.customer_id);
 return '<div class=inv><div class=inv-top><div class=inv-co>'+(c.logo?'<img src="'+c.logo+'" style="max-height:56px">':'')
 +'<b>'+esc(c.company_ar||'')+'</b><div>'+esc(c.company_en||'')+'</div>'
 +(c.cr?'<div>س . ج : '+esc(c.cr)+'</div>':'')+(c.tax?'<div>ب ض : '+esc(c.tax)+'</div>':'')+(c.address?'<div>'+esc(c.address)+'</div>':'')+'</div></div>'
 +'<div class=inv-line><div>فاتوره رقم : <b>'+esc(v.number)+'</b></div><div>التاريخ : '+fdate(v.date)+'</div><div>الموزع : '+esc(c.dist||'')+'</div></div>'
 +'<div class=inv-line><div>إسم العميل : <b>'+esc(a.name||'')+'</b></div>'+(a.address?'<div>العنوان : '+esc(a.address)+'</div>':'')+'<div>رقم تليفون : <span dir=ltr>'+esc(a.phone||'')+'</span></div></div>'
 +'<table class=inv-tbl><tr><th>م</th><th>إسم الصنف</th><th>العدد</th><th>تاريخ الصلاحيه</th><th>التشغيله</th><th>سعر الجمهور</th><th>الإجمالي</th></tr>'
 +'<tr><td>1</td><td>'+esc(c.pname)+'</td><td>'+n(v.qty)+'</td><td>'+esc(v.expiry||'')+'</td><td>'+esc(v.batch||'')+'</td><td>'+n(v.price)+'</td><td>'+n(v.subtotal)+'</td></tr></table>'
 +'<div class=inv-tot><div><span>الاجمالي قبل الخصم</span><b>'+n(v.subtotal)+'</b></div>'
 +(v.discount?'<div><span>اجمالي خصم الصنف : '+n(v.discount)+'%</span><b>'+n(Math.round(v.subtotal*v.discount)/100)+'</b></div>':'')
 +'<div class=grand><span>اجمالي الفاتوره</span><b>'+n(v.total)+' جنيه</b></div>'
 +(v.paid?'<div><span>المدفوع الآن</span><b>'+n(v.paid)+'</b></div><div><span>المتبقي</span><b>'+n(v.total-v.paid)+'</b></div>':'')
 +(v.terms!=null?'<div><span>مدة السداد</span><b>'+v.terms+' يوم</b></div>':'')+'</div>'
 +(v.note?'<div class=inv-note>ملاحظات: '+esc(v.note)+'</div>':'')
 +'<div class=inv-sign><span>توقيع المستلم: ................</span></div></div>'+'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> <button class="add sm" onclick="invWa('+v.id+')">واتساب</button> <button class="add sm grey" onclick="go(\'invoices\')">رجوع</button> <span class=hint>رصيد العميل الحالي: <b>'+n(Math.round(L.balance))+'</b> جنيه</span></div>'}
window.invWa=id=>{const s=store(),c=s.cfg,v=s.invoices.find(x=>x.id===id);const a=custById(s,v.customer_id)||{};
 const t='فاتورة رقم '+v.number+'\n'+c.company_ar+'\nالعميل: '+(a.name||'')+'\nالتاريخ: '+fdate(v.date)+'\n'+c.pname+' × '+v.qty+' × '+n(v.price)+' = '+n(v.subtotal)+(v.discount?'\nخصم '+v.discount+'%':'')+'\nالإجمالي: '+n(v.total)+' جنيه'+(v.paid?'\nالمدفوع: '+n(v.paid)+' — المتبقي: '+n(v.total-v.paid):'');
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};

/* ===== العملاء ===== */
function VCust(){const s=store();
 let h='<h3>➕ عميل جديد</h3><form onsubmit="custAdd(event)"><input name=name placeholder="اسم العميل (صيدلية/تاجر)" required><input name=phone placeholder="التليفون"><input name=contact placeholder="الشخص المسؤول"><input name=address placeholder="العنوان"><label class=fl>خصم دائم %<input name=discount type=number step=0.01 min=0 max=100 placeholder="0"></label><button class=add>إضافة</button></form>';
 h+='<table><tr><th>الاسم</th><th>تليفون</th><th>المتبقي</th><th></th></tr>'+(s.customers||[]).map(a=>{const L=ledger(s,a.id);
  return '<tr><td><a href="#stmt" onclick="stmtFor('+a.id+');return false">'+esc(a.name)+'</a>'+(a.contact?'<br><small class=hint>'+esc(a.contact)+'</small>':'')+'</td><td dir=ltr>'+esc(a.phone||'')+'</td><td class="'+(L.balance>0.005?'over':'')+'">'+n(Math.round(L.balance))+'</td><td><button class="add sm grey" onclick="custEdit('+a.id+')">✎</button> <button class=x onclick="custDel('+a.id+')">×</button></td></tr>'}).join('')+'</table>';
 return h}
window.custAdd=e=>{e.preventDefault();const f=new FormData(e.target);const s=store();
 s.customers.push({id:nid(s,'customers'),name:String(f.get('name')).trim(),phone:String(f.get('phone')||'').trim(),contact:String(f.get('contact')||'').trim(),address:String(f.get('address')||'').trim(),discount:+f.get('discount')||0});
 save(s);render()};
window.custEdit=id=>{const s=store(),a=custById(s,id);if(!a)return;
 const nm2=prompt('اسم العميل:',a.name);if(nm2==null)return;if(nm2.trim())a.name=nm2.trim();
 const ph=prompt('التليفون:',a.phone||'');if(ph!=null)a.phone=ph.trim();
 save(s);render()};
window.custDel=id=>{const s=store(),a=custById(s,id);if(!a)return;
 if(!confirm('حذف العميل "'+a.name+'"؟ (فواتيره هتفضل في السجلات بس من غير اسم مربوط)'))return;
 s.customers=s.customers.filter(x=>x.id!==id);save(s);render()};
window.stmtFor=id=>{stmtAcc=id;go('stmt')};

/* ===== كشف حساب + تحصيل ===== */
function VStmt(){const s=store();const a=custById(s,stmtAcc);
 if(!a)return '<p class=hint>اختار عميل من «العملاء» الأول.</p>';
 const L=ledger(s,a.id),T=TODAY();
 const rows=L.invs.map(v=>({d:v.date,t:'فاتورة '+v.number,amt:v.total})).concat(L.pays.map(p=>({d:p.date,t:'تحصيل'+(p.note?' — '+p.note:''),amt:-p.amount})))
  .concat(L.invs.filter(v=>+v.paid>0).map(v=>({d:v.date,t:'مدفوع مع فاتورة '+v.number,amt:-v.paid})))
  .sort((x,y)=>String(x.d).localeCompare(String(y.d)));
 let h='<h3>كشف حساب: '+esc(a.name)+'</h3><p class=hint>'+esc(a.phone||'')+' '+esc(a.address||'')+'</p>'
 +'<div class=cards><div class=card>إجمالي الفواتير<b>'+n(Math.round(L.owed))+'</b></div><div class=card>المدفوع<b>'+n(Math.round(L.paid))+'</b></div><div class=card>المتبقي<b class="'+(L.balance>0.005?'over':'')+'">'+n(Math.round(L.balance))+'</b></div></div>'
 +'<h3>تسجيل تحصيل</h3><form onsubmit="payAdd(event)"><input name=amount type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=date type=date value="'+T+'"><input name=note placeholder="ملاحظة (رقم إيصال..)"><button class=add>تسجيل</button></form>'
 +'<table><tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th></tr>'+rows.map(r=>'<tr><td>'+fdate(r.d)+'</td><td>'+esc(r.t)+'</td><td class="'+(r.amt<0?'':'over')+'">'+n(Math.abs(Math.round(r.amt)))+(r.amt<0?' -':'')+'</td></tr>').join('')+'</table>'
 +'<div class="panel noprint"><button class="add sm" onclick="stmtWa()">واتساب كشف الحساب</button> <button class="add sm grey" onclick="go(\'cust\')">رجوع</button></div>';
 return h}
window.payAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 const amt=+f.amount;if(!(amt>0))return alert('اكتب المبلغ');
 s.payments.push({id:nid(s,'payments'),customer_id:stmtAcc,amount:amt,date:f.date||TODAY(),note:f.note||''});
 save(s);render()};
window.stmtWa=()=>{const s=store(),c=s.cfg,a=custById(s,stmtAcc);const L=ledger(s,a.id);
 const t='كشف حساب - '+c.company_ar+'\nالعميل: '+a.name+'\nإجمالي الفواتير: '+n(L.owed)+'\nالمدفوع: '+n(L.paid)+'\nالمتبقي: '+n(L.balance)+' جنيه';
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};

/* ===== المخزن ===== */
function VStock(){const s=store(),c=s.cfg;const oh=onHand(s);
 const sold=(s.invoices||[]).reduce((t,v)=>t+(+v.qty||0),0);
 const inn=(s.moves||[]).reduce((t,m)=>t+(+m.qty||0),0);
 const low=+c.lowstock||0;
 let h='<div class=cards><div class=card>المتاح الآن<b class="'+(low&&oh<=low?'over':'')+'">'+n(oh)+'</b></div><div class=card>إجمالي الوارد<b>'+n(inn)+'</b></div><div class=card>إجمالي المباع<b>'+n(sold)+'</b></div></div>';
 if(low&&oh<=low)h+='<p class=over>⚠ المخزن وصل لحد التنبيه ('+n(low)+') — اطلب وارد جديد.</p>';
 h+='<h3>➕ إضافة وارد</h3><form onsubmit="moveAdd(event)"><input name=qty type=number step=1 placeholder="العدد (+ وارد / - تسوية)" required><input name=date type=date value="'+TODAY()+'"><input name=note placeholder="ملاحظة (رقم إذن، تسوية..)"><button class=add>تسجيل</button></form>';
 const ms=(s.moves||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 h+='<h3>حركات المخزن ('+ms.length+')</h3>'+ms.map(m=>'<div class=invrow><span class=no>'+(m.qty>=0?'📥':'📤')+'</span><span class=m><b>'+(m.qty>=0?'+':'')+n(m.qty)+'</b>'+(m.note?' <small class=hint>· '+esc(m.note)+'</small>':'')+'<br><small>'+fdate(m.date)+'</small></span><button class=x onclick="moveDel('+m.id+')">×</button></div>').join('')||'';
 return h}
window.moveAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 const q=+f.qty;if(!q)return alert('اكتب العدد');
 s.moves.push({id:nid(s,'moves'),qty:q,date:f.date||TODAY(),note:f.note||''});save(s);render()};
window.moveDel=id=>{const s=store();if(!confirm('حذف الحركة؟'))return;s.moves=s.moves.filter(m=>m.id!==id);save(s);render()};

/* ===== الإعدادات ===== */
function VSettings(){const s=store(),c=s.cfg;
 let h='<h3>المنتج</h3><form onsubmit="cfgSave(event)">'
 +'<input name=pname placeholder="اسم المنتج" value="'+esc(c.pname||'')+'"><label class=fl>سعر البيع الافتراضي<input name=price type=number step=0.01 min=0 value="'+(c.price||0)+'"></label>'
 +'<label class=fl>حد تنبيه المخزن<input name=lowstock type=number min=0 value="'+(c.lowstock||0)+'"></label>'
 +'<h3>بيانات الشركة (هيدر الفاتورة وكشف الحساب)</h3>'
 +'<input name=company_ar placeholder="اسم الشركة (عربي)" value="'+esc(c.company_ar||'')+'"><input name=company_en placeholder="اسم الشركة (إنجليزي)" value="'+esc(c.company_en||'')+'">'
 +'<input name=cr placeholder="سجل تجاري" value="'+esc(c.cr||'')+'"><input name=tax placeholder="بطاقة ضريبية" value="'+esc(c.tax||'')+'"><input name=address placeholder="العنوان" value="'+esc(c.address||'')+'"><input name=dist placeholder="اسم المندوب/الموزع" value="'+esc(c.dist||'')+'">'
 +'<label class=fl>رقم الفاتورة التالي<input name=invno type=number min=1 value="'+(c.invno||1)+'"></label>'
 +'<label class=fl>مدة السداد الافتراضية (يوم)<input name=terms type=number min=0 value="'+(c.terms!=null?c.terms:30)+'"></label>'
 +'<button class=add>حفظ</button></form>';
 h+='<h3>اللوجو (اختياري)</h3><div class=panel>'+(c.logo?'<img src="'+c.logo+'" style="max-height:60px"> ':'')+'<input type=file accept="image/*" onchange="logoSet(this)">'+(c.logo?' <button class="add sm grey" onclick="logoDel()">مسح اللوجو</button>':'')+'</div>';
 h+=(window.cloudPanel?cloudPanel():'');
 return h}
window.cfgSave=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 for(const k of['pname','company_ar','company_en','cr','tax','address','dist'])s.cfg[k]=String(f[k]||'').trim();
 for(const k of['price','lowstock','invno','terms'])s.cfg[k]=+f[k]||0;
 save(s);document.getElementById('brand').textContent=s.cfg.pname||'بيتبول كريم';alert('اتحفظ ✅');render()};
window.logoSet=inp=>{const f=inp.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{const s=store();s.cfg.logo=r.result;save(s);render()};r.readAsDataURL(f)};
window.logoDel=()=>{const s=store();s.cfg.logo='';save(s);render()};

render();
