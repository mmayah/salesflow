/* الكافيه — كاشير وإدارة: كاشير + طاولات/تيك أواي + يومية وتقفيلة + منيو */
const KEY='cafe.v1';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=x=>Number(x||0).toLocaleString('en-US');
const TODAY=()=>new Date().toISOString().slice(0,10);
const NOWT=()=>new Date().toTimeString().slice(0,5);
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
function nid(s,k){s._id[k]=(s._id[k]||0)+1;return s._id[k]}
function emptyState(){return{_id:{},
 menu:[
  {id:1,name:'شاي',price:10,cat:'مشروبات ساخنة'},{id:2,name:'قهوة تركي',price:20,cat:'مشروبات ساخنة'},
  {id:3,name:'نسكافيه',price:25,cat:'مشروبات ساخنة'},{id:4,name:'كابتشينو',price:35,cat:'مشروبات ساخنة'},
  {id:5,name:'عصير',price:25,cat:'مشروبات باردة'},{id:6,name:'مياه معدنية',price:10,cat:'مشروبات باردة'},
  {id:7,name:'حلويات',price:30,cat:'حاجة حلوة'}],
 orders:[],expenses:[],closings:[],
 cfg:{name:'الكافيه',address:'',phone:'',tables:10,footer:'شكراً لزيارتكم',orderno:1},
 _seed:{menu:7}}}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=emptyState();localStorage.setItem(KEY,JSON.stringify(s))}
 for(const t of['menu','orders','expenses','closings'])if(!s[t])s[t]=[];
 if(!s._id)s._id={};if(!s.cfg)s.cfg=emptyState().cfg;
 return s}
const save=s=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('cafe.v1.mt',String(Date.now()));localStorage.setItem('cafe.v1.dirty','1');if(window.cloudPush)cloudPush()};
const oTotal=o=>o.items.reduce((t,i)=>t+i.price*i.qty,0);
const dTotal=d=>Object.entries(d.items).reduce((t,[id,q])=>{const m=(store().menu||[]).find(x=>x.id===+id);return t+(m?m.price*q:0)},0);
const paidToday=s=>(s.orders||[]).filter(o=>o.status==='paid'&&o.d===TODAY());
const expToday=s=>(s.expenses||[]).filter(e=>e.d===TODAY());

/* ===== القوالب ===== */
const TABS={cashier:'الكاشير',day:'اليومية',menu:'المنيو',settings:'الإعدادات'};
let route='cashier',draft=null,editId=null;
function go(r){route=r;render()}
async function render(){const nav=document.getElementById('nav');
 nav.innerHTML=Object.entries(TABS).map(([k,v])=>'<button class="'+(route===k?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 const V={cashier:VCashier,day:VDay,menu:VMenu,settings:VSettings};
 let h;
 if(route.startsWith('ord-'))h=VOrd(+route.slice(4));
 else if(route.startsWith('close-'))h=VClose(+route.slice(6));
 else h=(V[route]||VCashier)();
 document.getElementById('app').innerHTML=h}

/* ===== الكاشير ===== */
function VCashier(){const s=store(),c=s.cfg;
 if(!draft)draft={type:'table',table:'',items:{}};
 const d=draft,tot=dTotal(d),open=(s.orders||[]).filter(o=>o.status==='open');
 let h='<div class=wlcm>☕ الكاشير <small>· '+esc(c.name)+'</small></div>';
 if(open.length){h+='<div class=chips>'+open.map(o=>'<button class=chip onclick="loadOrder('+o.id+')">'+(o.type==='table'?'🪑 طاولة '+esc(o.table):'🥡 تيك أواي')+' #'+o.n+' <small>· '+n(oTotal(o))+' ج</small></button>').join('')+'</div>'}
 if(editId)h+='<p class=hint>بتعدّل طلب مفتوح #'+(s.orders.find(o=>o.id===editId)||{}).n+' — <a href="#" onclick="cancelEdit();return false">إلغاء التعديل</a></p>';
 h+='<div class=tseg><button class="'+(d.type==='table'?'on':'')+'" onclick="setType(\'table\')">🪑 طاولة</button><button class="'+(d.type==='away'?'on':'')+'" onclick="setType(\'away\')">🥡 تيك أواي</button></div>';
 if(d.type==='table'){h+='<form onsubmit="return false"><select onchange="setTable(this.value)"><option value="" '+(!d.table?'selected':'')+'>اختار الطاولة…</option>'+Array.from({length:+c.tables||10},(_,i)=>'<option value="'+(i+1)+'" '+(+d.table===i+1?'selected':'')+'>طاولة '+(i+1)+'</option>').join('')+'</select></form>'}
 const cats=[...new Set((s.menu||[]).map(m=>m.cat||'عام'))];
 for(const cat of cats){h+='<div class=mcat>'+esc(cat)+'</div><div class=mgrid>'+(s.menu||[]).filter(m=>(m.cat||'عام')===cat).map(m=>'<button class=mitem onclick="addItem('+m.id+')"><b>'+esc(m.name)+'</b><span>'+n(m.price)+' ج</span></button>').join('')+'</div>'}
 const lines=Object.entries(d.items).filter(([,q])=>q>0);
 if(lines.length){
  h+='<div class=mcat>الطلب الحالي</div>'+lines.map(([id,q])=>{const m=(s.menu||[]).find(x=>x.id===+id);if(!m)return'';
   return '<div class=oline><span class=nm><b>'+esc(m.name)+'</b> <small>'+n(m.price)+' ج</small></span><button class=qbtn onclick="decItem('+id+')">−</button><b>'+q+'</b><button class=qbtn onclick="addItem('+id+')">+</button><b>'+n(m.price*q)+'</b></div>'}).join('')
  +'<div class=panel><div>إجمالي الطلب: <b>'+n(tot)+'</b> جنيه</div></div>'
  +'<button class="add t13big" onclick="payOrder()">💵 دفع '+n(tot)+' وطباعة الإيصال</button>'
  +'<button class="add t13big grey" onclick="parkOrder()">⏸ حفظ الطلب مفتوح (هيدفع بعدين)</button>';
 }else h+='<p class=hint>دوس على الأصناف فوق عشان تضيفها للطلب.</p>';
 return h}
window.setType=t=>{draft.type=t;render()};
window.setTable=v=>{draft.table=+v;render()};
window.addItem=id=>{draft.items[id]=(draft.items[id]||0)+1;render()};
window.decItem=id=>{draft.items[id]=Math.max(0,(draft.items[id]||0)-1);if(!draft.items[id])delete draft.items[id];render()};
window.loadOrder=id=>{const s=store(),o=s.orders.find(x=>x.id===id);if(!o)return;
 editId=id;draft={type:o.type,table:o.table||1,items:{}};for(const it of o.items){const m=(s.menu||[]).find(x=>x.name===it.name);if(m)draft.items[m.id]=it.qty}
 render()};
window.cancelEdit=()=>{editId=null;draft=null;render()};
function findOpenFor(s,type,table){return type==='table'?(s.orders||[]).find(o=>o.status==='open'&&o.type==='table'&&String(o.table)===String(table)):null}
function mergeItems(o,items){for(const it of items){const ex=o.items.find(x=>x.name===it.name&&x.price===it.price);if(ex)ex.qty+=it.qty;else o.items.push(it)}}
function buildItems(s,d){return Object.entries(d.items).filter(([,q])=>q>0).map(([id,q])=>{const m=(s.menu||[]).find(x=>x.id===+id);return m?{name:m.name,price:m.price,qty:q}:null}).filter(Boolean)}
window.parkOrder=()=>{const s=store(),d=draft;const items=buildItems(s,d);
 if(!items.length)return alert('الطلب فاضي');
 if(d.type==='table'&&!d.table)return alert('اختار رقم الطاولة الأول (أو حوّل لتيك أواي)');
 if(editId){const o=s.orders.find(x=>x.id===editId);if(o){o.items=items;o.type=d.type;o.table=d.type==='table'?d.table:''}}
 else{const ex=findOpenFor(s,d.type,d.table);
  if(ex)mergeItems(ex,items);
  else{s.orders.push({id:nid(s,'orders'),n:+s.cfg.orderno||1,type:d.type,table:d.type==='table'?d.table:'',items,status:'open',d:TODAY(),t:NOWT()});s.cfg.orderno=(+s.cfg.orderno||1)+1}}
 save(s);editId=null;draft=null;render()};
window.payOrder=()=>{const s=store(),d=draft;const items=buildItems(s,d);
 if(!items.length)return alert('الطلب فاضي');
 if(d.type==='table'&&!d.table)return alert('اختار رقم الطاولة الأول (أو حوّل لتيك أواي)');
 let o;
 if(editId){o=s.orders.find(x=>x.id===editId);if(!o){editId=null;draft=null;return render()}o.items=items;o.type=d.type;o.table=d.type==='table'?d.table:'';o.status='paid';o.paidAt=NOWT()}
 else{const ex=findOpenFor(s,d.type,d.table);
  if(ex){mergeItems(ex,items);ex.status='paid';ex.paidAt=NOWT();o=ex}
  else{o={id:nid(s,'orders'),n:+s.cfg.orderno||1,type:d.type,table:d.type==='table'?d.table:'',items,status:'paid',d:TODAY(),t:NOWT(),paidAt:NOWT()};s.orders.push(o);s.cfg.orderno=(+s.cfg.orderno||1)+1}}
 save(s);const oid=o.id;editId=null;draft=null;go('ord-'+oid)};
window.payOpen=id=>{const s=store(),o=s.orders.find(x=>x.id===id);if(!o)return;o.status='paid';o.paidAt=NOWT();save(s);render()};
window.delOrder=id=>{const s=store();if(!confirm('حذف الطلب ده؟'))return;s.orders=s.orders.filter(o=>o.id!==id);save(s);if(editId===id){editId=null;draft=null}render()};

/* ===== إيصال الطلب ===== */
function VOrd(id){const s=store(),c=s.cfg,o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب مش موجود.</p>';
 return '<div class=inv><div class=inv-top><div class=inv-co><b>'+esc(c.name||'الكافيه')+'</b>'
 +(c.address?'<div>'+esc(c.address)+'</div>':'')+(c.phone?'<div dir=ltr>'+esc(c.phone)+'</div>':'')+'</div></div>'
 +'<div class=inv-line><div>إيصال رقم : <b>'+o.n+'</b></div><div>التاريخ : '+fdate(o.d)+' '+esc(o.t||'')+'</div><div>'+(o.type==='table'?'طاولة : <b>'+esc(o.table)+'</b>':'<b>تيك أواي</b>')+'</div></div>'
 +'<table class=inv-tbl><tr><th>م</th><th>الصنف</th><th>العدد</th><th>السعر</th><th>الإجمالي</th></tr>'
 +o.items.map((it,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(it.name)+'</td><td>'+it.qty+'</td><td>'+n(it.price)+'</td><td>'+n(it.price*it.qty)+'</td></tr>').join('')+'</table>'
 +'<div class=inv-tot><div class=grand><span>الإجمالي</span><b>'+n(oTotal(o))+' جنيه</b></div></div>'
 +(c.footer?'<div class=inv-note style="text-align:center">'+esc(c.footer)+'</div>':'')+'</div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +(o.status==='open'?'<button class="add sm" onclick="payOpen('+o.id+')">💵 اتدفع — قفّله</button> ':'')
 +'<button class="add sm grey" onclick="go(\'cashier\')">رجوع للكاشير</button> <button class=x onclick="delOrder('+o.id+');go(\'cashier\')">حذف</button> '
 +'<span class=hint>'+(o.status==='paid'?'✅ مدفوع':'⏸ مفتوح')+'</span></div>'}

/* ===== اليومية ===== */
function VDay(){const s=store();const paid=paidToday(s),exp=expToday(s);
 const sales=paid.reduce((t,o)=>t+oTotal(o),0),expSum=exp.reduce((t,e)=>t+e.amt,0);
 let h='<div class=cards><div class=card>مبيعات النهاردة<b>'+n(sales)+'</b></div><div class=card>عدد الطلبات<b>'+paid.length+'</b></div><div class=card>المصاريف<b class="'+(expSum?'over':'')+'">'+n(expSum)+'</b></div><div class=card>صافي الدرج<b>'+n(sales-expSum)+'</b></div></div>';
 h+='<h3>➕ تسجيل مصروف</h3><form onsubmit="expAdd(event)"><input name=amt type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=t placeholder="البيان (مشتريات، أجرة..)" required><button class=add>تسجيل</button></form>';
 if(exp.length)h+='<table><tr><th>البيان</th><th>المبلغ</th><th></th></tr>'+exp.map(e=>'<tr><td>'+esc(e.t)+'</td><td class=over>'+n(e.amt)+'</td><td><button class=x onclick="expDel('+e.id+')">×</button></td></tr>').join('')+'</table>';
 const todays=(s.orders||[]).filter(o=>o.d===TODAY()).sort((a,b)=>b.id-a.id);
 h+='<h3>طلبات النهاردة ('+todays.length+')</h3>'+(todays.map(o=>'<div class=invrow><span class=no>#'+o.n+'</span><span class=m><b>'+(o.type==='table'?'🪑 طاولة '+esc(o.table):'🥡 تيك أواي')+'</b><br><small>'+esc(o.t||'')+' · '+o.items.reduce((t,i)=>t+i.qty,0)+' صنف</small></span><b>'+n(oTotal(o))+'</b><span class="tag'+(o.status==='paid'?'':' off')+'">'+(o.status==='paid'?'مدفوع':'مفتوح')+'</span><button class="add sm" onclick="go(\'ord-'+o.id+'\')">عرض</button><button class=x onclick="delOrder('+o.id+')">×</button></div>').join('')||'<p class=hint>لسه مفيش طلبات النهاردة</p>');
 h+='<button class="add t13big" onclick="closeDay()">🧾 تقفيلة اليوم وطباعة التقرير</button>';
 const cl=(s.closings||[]).slice().sort((a,b)=>String(b.d).localeCompare(String(a.d)));
 if(cl.length)h+='<h3>التقفيلات السابقة</h3>'+cl.map(x=>'<div class=invrow><span class=no>'+fdate(x.d)+'</span><span class=m><b>مبيعات '+n(x.sales)+' ج</b><br><small>'+x.orders+' طلب · مصاريف '+n(x.expenses)+' ج</small></span><b>'+n(x.net)+'</b><button class="add sm" onclick="go(\'close-'+x.id+'\')">عرض</button><button class=x onclick="closeDel('+x.id+')">×</button></div>').join('');
 return h}
window.expAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 const amt=+f.amt;if(!(amt>0))return alert('اكتب المبلغ');
 s.expenses.push({id:nid(s,'expenses'),d:TODAY(),t:String(f.t||'').trim(),amt});save(s);render()};
window.expDel=id=>{const s=store();if(!confirm('حذف المصروف؟'))return;s.expenses=s.expenses.filter(e=>e.id!==id);save(s);render()};
window.closeDay=()=>{const s=store();const paid=paidToday(s),exp=expToday(s);
 if(!paid.length&&!exp.length)return alert('مفيش حاجة النهاردة تتقفل');
 const sales=paid.reduce((t,o)=>t+oTotal(o),0),expSum=exp.reduce((t,e)=>t+e.amt,0);
 if(!confirm('تقفيلة النهاردة؟ مبيعات '+n(sales)+' ج، مصاريف '+n(expSum)+' ج، صافي '+n(sales-expSum)+' ج'))return;
 const items={};for(const o of paid)for(const it of o.items){items[it.name]=items[it.name]||{qty:0,amt:0};items[it.name].qty+=it.qty;items[it.name].amt+=it.qty*it.price}
 const x={id:nid(s,'closings'),d:TODAY(),at:NOWT(),orders:paid.length,sales,expenses:expSum,net:sales-expSum,
  items:Object.entries(items).map(([name,v])=>({name,qty:v.qty,amt:v.amt})),expList:exp.map(e=>({t:e.t,amt:e.amt}))};
 s.closings.push(x);save(s);go('close-'+x.id)};
window.closeDel=id=>{const s=store();if(!confirm('حذف التقفيلة؟ (الطلبات والمصاريف نفسها مش هتتمسح)'))return;s.closings=s.closings.filter(x=>x.id!==id);save(s);render()};
function VClose(id){const s=store(),c=s.cfg,x=(s.closings||[]).find(y=>y.id===id);
 if(!x)return '<p class=hint>التقفيلة مش موجودة.</p>';
 return '<div class=inv><div class=inv-top><div class=inv-co><b>'+esc(c.name||'الكافيه')+'</b><div>تقفيلة يوم '+fdate(x.d)+(x.at?' · '+esc(x.at):'')+'</div></div></div>'
 +'<table class=inv-tbl><tr><th>الصنف</th><th>العدد المباع</th><th>الإجمالي</th></tr>'
 +x.items.map(it=>'<tr><td>'+esc(it.name)+'</td><td>'+it.qty+'</td><td>'+n(it.amt)+'</td></tr>').join('')+'</table>'
 +(x.expList&&x.expList.length?'<table class=inv-tbl><tr><th>مصروف</th><th>المبلغ</th></tr>'+x.expList.map(e=>'<tr><td>'+esc(e.t)+'</td><td>'+n(e.amt)+'</td></tr>').join('')+'</table>':'')
 +'<div class=inv-tot><div><span>عدد الطلبات</span><b>'+x.orders+'</b></div><div><span>إجمالي المبيعات</span><b>'+n(x.sales)+'</b></div><div><span>المصاريف</span><b>'+n(x.expenses)+'</b></div><div class=grand><span>صافي الدرج</span><b>'+n(x.net)+' جنيه</b></div></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> <button class="add sm grey" onclick="go(\'day\')">رجوع</button></div>'}

/* ===== المنيو ===== */
function VMenu(){const s=store();
 const cats=[...new Set((s.menu||[]).map(m=>m.cat||'عام'))];
 let h='<h3>➕ صنف جديد</h3><form onsubmit="menuAdd(event)"><input name=name placeholder="اسم الصنف" required><input name=price type=number step=0.01 min=0 placeholder="السعر" required><select name=cat onchange="catSel(this)">'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'<option value="__new">➕ قسم جديد…</option></select><input name=newcat placeholder="اسم القسم الجديد" style="display:none"><button class=add>إضافة</button></form>';
 h+='<table><tr><th>الصنف</th><th>القسم</th><th>السعر</th><th></th></tr>'+(s.menu||[]).map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+esc(m.cat||'')+'</td><td>'+n(m.price)+'</td><td><button class="add sm grey" onclick="menuEdit('+m.id+')">✎</button> <button class=x onclick="menuDel('+m.id+')">×</button></td></tr>').join('')+'</table>';
 return h}
window.catSel=sel=>{const i=sel.form.newcat;i.style.display=sel.value==='__new'?'':'none';if(sel.value==='__new')i.focus()};
window.menuAdd=e=>{e.preventDefault();const f=new FormData(e.target);const s=store();
 let cat=String(f.get('cat')||'').trim();if(cat==='__new')cat=String(f.get('newcat')||'').trim();
 s.menu.push({id:nid(s,'menu'),name:String(f.get('name')).trim(),price:+f.get('price')||0,cat:cat||'عام'});
 save(s);render()};
window.menuEdit=id=>{const s=store(),m=s.menu.find(x=>x.id===id);if(!m)return;
 const nm2=prompt('اسم الصنف:',m.name);if(nm2==null)return;if(nm2.trim())m.name=nm2.trim();
 const pr=prompt('السعر:',m.price);if(pr!=null&&+pr>=0)m.price=+pr;
 const ct=prompt('القسم:',m.cat||'');if(ct!=null)m.cat=ct.trim()||'عام';
 save(s);render()};
window.menuDel=id=>{const s=store(),m=s.menu.find(x=>x.id===id);if(!m)return;
 if(!confirm('حذف "'+m.name+'" من المنيو؟ (الطلبات القديمة مش هتتأثر)'))return;
 s.menu=s.menu.filter(x=>x.id!==id);save(s);render()};

/* ===== الإعدادات ===== */
function VSettings(){const s=store(),c=s.cfg;
 let h='<h3>بيانات الكافيه (هيدر الإيصال والتقفيلة)</h3><form onsubmit="cfgSave(event)">'
 +'<input name=name placeholder="اسم الكافيه" value="'+esc(c.name||'')+'"><input name=address placeholder="العنوان" value="'+esc(c.address||'')+'"><input name=phone placeholder="التليفون" value="'+esc(c.phone||'').replace(/"/g,'&quot;')+'">'
 +'<input name=footer placeholder="جملة آخر الإيصال" value="'+esc(c.footer||'')+'">'
 +'<label class=fl>عدد الطاولات<input name=tables type=number min=1 max=99 value="'+(+c.tables||10)+'"></label>'
 +'<label class=fl>رقم الطلب التالي<input name=orderno type=number min=1 value="'+(+c.orderno||1)+'"></label>'
 +'<button class=add>حفظ</button></form>';
 h+=(window.cloudPanel?cloudPanel():'');
 return h}
window.cfgSave=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 for(const k of['name','address','phone','footer'])s.cfg[k]=String(f[k]||'').trim();
 for(const k of['tables','orderno'])s.cfg[k]=+f[k]||0;
 save(s);document.getElementById('brand').textContent=s.cfg.name||'الكافيه';alert('اتحفظ ✅');render()};

render();
