/* SalesFlow round 2: purchases, returns, payments, statements, alerts, report, backup, password */
TB.push('purchases','returns','payments');NUM.push('amount','terms','paid');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CFGD={terms:30,expdays:90,lowstock:10,monthtarget:0,backupdays:7,pinv:1};
function fixCfg(){const s=store();let ch=false;for(const k in CFGD)if(s.cfg[k]==null){s.cfg[k]=CFGD[k];ch=true}if(ch)save(s)}
const addDays=(ds,k)=>{const d=new Date(String(ds)+'T12:00:00');d.setDate(d.getDate()+(+k||0));return d.toISOString().slice(0,10)};
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const expEnd=e=>{const p=String(e).split('-').map(Number);return new Date(p[0],p[1],0,12).toISOString().slice(0,10)};
const TODAY=()=>iso(new Date());
const fdate=d=>{const t=String(d).split('-');return t.length===3?t[2]+'/'+t[1]+'/'+t[0]:d};
const nid=(s,k)=>(s._id[k]=(s._id[k]||0)+1);
const r2=x=>+(+x).toFixed(2);

/* ---------- ledger ---------- */
function ledger(S,accId){const invs=S.invoices.filter(v=>v.account_id==accId).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const pays=S.payments.filter(p=>p.account_id==accId),rets=S.returns.filter(r=>r.type==='customer'&&r.account_id==accId);
 const paidT=pays.reduce((a,p)=>a+p.amount,0),retT=rets.reduce((a,r)=>a+r.amount,0);let credit=paidT+retT;
 const rows=invs.map(v=>{const due=addDays(v.date,v.terms!=null?v.terms:S.cfg.terms);const pd=Math.min(credit,v.total);credit-=pd;return{v,due,paid:r2(pd),rem:r2(v.total-pd)}});
 const owed=invs.reduce((a,v)=>a+v.total,0),T0=TODAY();
 return{rows,owed:r2(owed),paid:r2(paidT),ret:r2(retT),balance:r2(owed-paidT-retT),overdue:rows.filter(r=>r.rem>0.005&&r.due<T0),pays,rets,invs}}

/* ---------- alerts ---------- */
function alerts(){const S=store(),c=S.cfg,out=[],T0=TODAY();
 for(const a of S.accounts){const L=ledger(S,a.id);
  const od=L.rows.filter(r=>r.rem>0.005&&r.due<T0);
  if(od.length){const sum=od.reduce((x,r)=>x+r.rem,0);out.push({lvl:'red',ic:'💰',txt:`${a.name}: متأخر ${n(sum)} جنيه (${od.length} فاتورة، أقدمها متأخرة ${daysBetween(od[0].due,T0)} يوم)`,tab:'statement',acc:a.id,key:'od'+a.id+'_'+od[0].v.id})}
  const soon=L.rows.filter(r=>r.rem>0.005&&r.due>=T0&&daysBetween(T0,r.due)<=3);
  if(soon.length){const sum=soon.reduce((x,r)=>x+r.rem,0);out.push({lvl:'amber',ic:'⏰',txt:`${a.name}: ${n(sum)} جنيه ميعاد سدادها خلال ٣ أيام`,tab:'statement',acc:a.id,key:'soon'+a.id+'_'+soon[0].v.id})}}
 for(const p of S.products){if(!(p.stock>0)||!p.expiry)continue;const d=daysBetween(T0,expEnd(p.expiry));
  if(d<0)out.push({lvl:'red',ic:'⛔',txt:`${p.name}: الصلاحية انتهت (${p.expiry}) والمخزون ${n(p.stock)}`,tab:'stock',key:'exp'+p.id+p.expiry});
  else if(d<=c.expdays)out.push({lvl:d<=30?'red':'amber',ic:'⌛',txt:`${p.name}: الصلاحية بتنتهي بعد ${d} يوم (${p.expiry})، المخزون ${n(p.stock)}`,tab:'stock',key:'exp'+p.id+p.expiry})}
 for(const p of S.products){const q=p.stock||0;if(q<=c.lowstock)out.push({lvl:q<=0?'red':'amber',ic:'📦',txt:q<=0?`${p.name}: المخزون خلص`:`${p.name}: مخزون قليل (${n(q)})`,tab:'stock',key:'low'+p.id+(q<=0?'z':'l')})}
 const fo=S.followups.filter(f=>!f.done&&f.due<T0);
 if(fo.length)out.push({lvl:'amber',ic:'📞',txt:`${fo.length} متابعة متأخرة`,tab:'followups',key:'fu'+fo.length});
 if(S.invoices.length||S.payments.length||S.purchases.length){const lb=localStorage.getItem('salesflow.lastbackup');
  if(!lb)out.push({lvl:'amber',ic:'💾',txt:'لسه معملتش نسخة احتياطية. البيانات على الموبايل بس.',tab:'settings',key:'bk0'});
  else{const d=daysBetween(lb,T0);if(d>c.backupdays)out.push({lvl:'amber',ic:'💾',txt:`آخر نسخة احتياطية من ${d} يوم`,tab:'settings',key:'bk'+lb})}}
 out.sort((a,b)=>(a.lvl==='red'?0:1)-(b.lvl==='red'?0:1));return out}
function updateBell(){let c=0;try{c=alerts().length}catch(e){}const b=$('#bc');if(b){b.textContent=c||'';b.style.display=c?'inline-block':'none'}}
async function pushNotify(title,body){try{let reg=await navigator.serviceWorker.getRegistration();if(!reg)reg=await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;await reg.showNotification(title,{body,tag:'salesflow',lang:'ar',dir:'rtl'})}catch(e){try{new Notification(title,{body})}catch(_){}}}
function digest(force){let A;try{A=alerts()}catch(e){return}if(!A.length||!('Notification'in window)||Notification.permission!=='granted')return;
 const k='salesflow.notified';let seen={};try{seen=JSON.parse(localStorage.getItem(k))||{}}catch(e){}
 const day=TODAY();if(seen.day!==day||!seen.keys)seen={day,keys:[]};
 const fresh=A.filter(a=>!seen.keys.includes(a.key));if(!fresh.length&&!force)return;
 const list=force?A:fresh;pushNotify('SalesFlow: '+list.length+' تنبيه',list.slice(0,4).map(a=>a.ic+' '+a.txt).join('\n'));
 seen.keys=A.map(a=>a.key);localStorage.setItem(k,JSON.stringify(seen))}
window.enableNotif=()=>{if(!('Notification'in window)){alert('المتصفح ده مش بيدعم إشعارات الجهاز. هتلاقي التنبيهات جوه البرنامج.');return}
 Notification.requestPermission().then(p=>{if(p==='granted')digest(true);render()})};
window.testNotif=()=>pushNotify('SalesFlow','الإشعارات شغالة ✅');

/* ---------- tabs / nav ---------- */
const NEWTABS={dash:'لوحة التحكم',alerts:'الإشعارات',accounts:'العملاء',invoices:'الفواتير',purchases:'المشتريات',returns:'المرتجعات',payments:'التحصيل',statement:'كشف حساب',stock:'المخزون',products:'المنتجات',sales:'المبيعات',report:'التقرير الشهري',targets:'التارجت',pipeline:'الصفقات',followups:'المتابعات',reps:'المناديب',settings:'الإعدادات'};
for(const k in tabs)delete tabs[k];Object.assign(tabs,NEWTABS);
if(!(cur in tabs)&&cur.indexOf('inv-')!==0)cur='dash';
window.nav=function(){$('#nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<button class="${k==cur||(k==='invoices'&&cur.indexOf('inv-')===0)?'on':''}" onclick="go('${k}')">${v}</button>`).join('')};
window.load=async function(){for(const t of['reps','products','accounts','deals','targets','sales','followups','ctypes','invoices','purchases','returns','payments'])D[t]=await api('GET',t)};
window.render=async function(){await load();nav();
 $('#app').innerHTML=cur.indexOf('inv-')===0?V.inv(cur.slice(4)):await V[cur]();updateBell();window.scrollTo(0,0)};
window.go=k=>{cur=k;location.hash=k;render()};

/* ---------- dashboard banner ---------- */
const _dash=V.dash;
V.dash=async function(){const A=alerts();const top=A.length?`<div class="panel alertbox" onclick="go('alerts')"><b>🔔 ${A.length} تنبيه محتاج انتباهك</b>${A.slice(0,3).map(a=>`<div class="al ${a.lvl}">${a.ic} ${esc(a.txt)}</div>`).join('')}<small>اضغط لعرض الكل</small></div>`:'';return top+await _dash()};

/* ---------- alerts view ---------- */
window.openAlert=(tab,acc)=>{if(acc)stmtAcc=acc;go(tab)};
V.alerts=function(){const A=alerts(),perm=('Notification'in window)?Notification.permission:'none';
 const dev=perm==='granted'?`<div class=panel>✅ إشعارات الجهاز شغالة. <button class="add sm" onclick="testNotif()">جرّب إشعار</button><p class=hint>الإشعارات بتوصل لما تفتح البرنامج أو يكون مفتوح في الخلفية. البرنامج مفيهوش سيرفر، فمفيش إشعار والتطبيق مقفول تمامًا.</p></div>`
  :perm==='denied'?'<div class=panel>إشعارات الجهاز مقفولة من إعدادات المتصفح. التنبيهات هتفضل تظهر هنا وعلى الجرس.</div>'
  :perm==='none'?'<div class=panel>المتصفح ده مش بيدعم إشعارات الجهاز. التنبيهات بتظهر هنا وعلى الجرس.</div>'
  :'<div class=panel><button class=add onclick="enableNotif()">🔔 تفعيل إشعارات الجهاز</button><p class=hint>على الآيفون لازم تضيف الصفحة للشاشة الرئيسية الأول (مشاركة ثم إضافة للشاشة الرئيسية).</p></div>';
 return `<h3>الإشعارات (${A.length})</h3>${dev}`+(A.length?A.map(a=>`<div class="invrow al ${a.lvl}"><span class=no>${a.ic}</span><span class=m>${esc(a.txt)}</span><button class="add sm" onclick="openAlert('${a.tab}',${a.acc||0})">فتح</button></div>`).join(''):'<p class=hint>مفيش تنبيهات دلوقتي. كله تمام ✅</p>')+
 '<p class=hint>التنبيهات: فواتير متأخرة أو قربت، صلاحية قربت أو انتهت، مخزون قليل، متابعات متأخرة، ونسخة احتياطية قديمة. الحدود بتتظبط من الإعدادات.</p>'};

/* ---------- products with edit ---------- */
let editP=null;
V.products=function(){const net=p=>n(p.price*(1-(p.discount||0)/100));
 const ip=(k,v,t='text',st='')=>`<input id=ep_${k} type=${t} ${st} value="${esc(v)}">`;
 const rows=D.products.map(p=>editP==p.id?`<tr><td>${ip('name',p.name)}</td><td>${ip('price',p.price,'number','step=0.01')}</td><td>${ip('discount',p.discount||0,'number','step=0.01')}</td><td>-</td><td>${ip('stock',p.stock||0,'number','step=1')}</td><td>${ip('expiry',p.expiry||'','month')}</td><td>${ip('batch',p.batch||'')}</td><td><button class=add onclick="saveProd(${p.id})">حفظ</button> <button class="add grey" onclick="editP=null;render()">إلغاء</button></td></tr>`
  :`<tr><td>${esc(p.name)}</td><td>${n(p.price)}</td><td>${n(p.discount||0)}</td><td>${net(p)}</td><td class="${(p.stock||0)<=0?'over':''}">${n(p.stock||0)}</td><td>${esc(p.expiry||'')}</td><td>${esc(p.batch||'')}</td><td><button class="add sm" onclick="editProd(${p.id})">تعديل</button> <button class=x onclick="del('products',${p.id})">×</button></td></tr>`).join('');
 return form('products',`<input name=name placeholder="المنتج" required><input name=price type=number step=0.01 placeholder="سعر الجمهور" required><input name=discount type=number step=0.01 min=0 max=100 value=0 placeholder="الخصم %"><input name=stock type=number step=1 placeholder="المخزون"><input name=expiry type=month placeholder="الصلاحية"><input name=batch placeholder="التشغيلة">`)+
 `<table><tr><th>المنتج</th><th>سعر الجمهور</th><th>الخصم %</th><th>بعد الخصم</th><th>المخزون</th><th>الصلاحية</th><th>التشغيلة</th><th></th></tr>${rows}</table>`};
window.editProd=id=>{editP=id;render()};
window.saveProd=async id=>{const g=k=>document.getElementById('ep_'+k).value;if(!g('name').trim()){alert('اكتب اسم المنتج');return}
 await api('PUT','products/'+id,{name:g('name').trim(),price:Number(g('price'))||0,discount:Number(g('discount'))||0,stock:Number(g('stock'))||0,expiry:g('expiry'),batch:g('batch')});editP=null;render()};

/* ---------- purchases ---------- */
let pd=null,pdEdit=null;
const newPd=()=>({date:today,supplier:'',note:'',items:[]});
V.purchases=function(){const d=pd=pd||newPd();
 const rows=d.items.map((it,i)=>`<tr><td>${esc(it.product_id?nm('products',it.product_id):it.newName+' (منتج جديد)')}</td><td>${n(it.qty)}</td><td>${esc(it.expiry||'')}</td><td>${esc(it.batch||'')}</td><td><button class=x onclick="pdRm(${i})">×</button></td></tr>`).join('');
 const list=D.purchases.slice().sort((a,b)=>b.id-a.id);
 return `<h3>${pdEdit?'تعديل فاتورة مشتريات رقم '+esc(pdEdit.number):'فاتورة مشتريات جديدة'}</h3><p class=hint>الكميات هنا بتزود المخزون تلقائيًا. ممكن تعدل الفاتورة بعد الحفظ، والمخزون بيتظبط.</p>
 <form onsubmit="return false"><input placeholder="المورد" value="${esc(d.supplier)}" onchange="pd.supplier=this.value"><input type=date value="${d.date}" onchange="pd.date=this.value"><input placeholder="ملاحظة" value="${esc(d.note)}" onchange="pd.note=this.value"></form>
 <form onsubmit="pdAdd(event)"><select name=product_id><option value="new">+ منتج جديد</option>${opts('products')}</select>
 <input name=newName placeholder="اسم المنتج (لو جديد)"><input name=newPrice type=number step=0.01 placeholder="سعر الجمهور (لو جديد)">
 <input name=qty type=number step=1 min=1 placeholder="الكمية" required><input name=expiry type=month placeholder="الصلاحية"><input name=batch placeholder="التشغيلة"><button class=add>إضافة صنف</button></form>
 ${d.items.length?`<table><tr><th>الصنف</th><th>الكمية</th><th>الصلاحية</th><th>التشغيلة</th><th></th></tr>${rows}</table><button class=add onclick="pdSave()">${pdEdit?'حفظ التعديل':'حفظ وإضافة للمخزون'}</button> ${pdEdit?'<button class="add grey" onclick="pdCancel()">إلغاء التعديل</button>':''}`:'<p class=hint>ضيف الأصناف الأول.</p>'}
 <h3>فواتير المشتريات</h3>${list.length?list.map(v=>`<div class=invrow><span class=no>${esc(v.number)}</span><span class=m>${esc(v.supplier||'-')}<br><small>${v.date} - ${v.items.map(i=>esc(nm('products',i.product_id))+' × '+n(i.qty)).join('، ')}</small></span><button class="add sm" onclick="pdLoad(${v.id})">تعديل</button><button class=x onclick="pdDel(${v.id})">×</button></div>`).join(''):'<p class=hint>لسه مفيش.</p>'}`};
window.pdAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const q=Number(f.qty)||0;if(!q){alert('اكتب الكمية');return}
 if(f.product_id==='new'){if(!f.newName.trim()){alert('اكتب اسم المنتج الجديد');return}pd.items.push({product_id:0,newName:f.newName.trim(),newPrice:Number(f.newPrice)||0,qty:q,expiry:f.expiry||'',batch:f.batch||''})}
 else pd.items.push({product_id:Number(f.product_id),qty:q,expiry:f.expiry||'',batch:f.batch||''});render()};
window.pdRm=i=>{pd.items.splice(i,1);render()};
window.pdCancel=()=>{pd=null;pdEdit=null;render()};
window.pdLoad=id=>{const v=D.purchases.find(x=>x.id==id);if(!v)return;pdEdit=v;pd=JSON.parse(JSON.stringify({date:v.date,supplier:v.supplier||'',note:v.note||'',items:v.items}));render()};
window.pdSave=()=>{const d=pd;if(!d||!d.items.length){alert('ضيف صنف واحد على الأقل');return}const s=store();let o=null;
 if(pdEdit){o=s.purchases.find(x=>x.id==pdEdit.id);if(o)for(const it of o.items){const p=s.products.find(p=>p.id==it.product_id);if(p)p.stock=r2((p.stock||0)-it.qty)}}
 const items=d.items.map(it=>{let pid=it.product_id;if(!pid){pid=nid(s,'products');s.products.push({id:pid,name:it.newName,price:it.newPrice||0,discount:0,stock:0,expiry:'',batch:''})}
  const p=s.products.find(p=>p.id==pid);p.stock=r2((p.stock||0)+it.qty);if(it.expiry)p.expiry=it.expiry;if(it.batch)p.batch=it.batch;return{product_id:pid,qty:it.qty,expiry:it.expiry||'',batch:it.batch||''}});
 if(o)Object.assign(o,{date:d.date,supplier:d.supplier,note:d.note,items});
 else{const num=Number(s.cfg.pinv||1);s.purchases.push({id:nid(s,'purchases'),number:String(num),date:d.date,supplier:d.supplier,note:d.note,items});s.cfg.pinv=num+1}
 save(s);pd=null;pdEdit=null;render()};
window.pdDel=id=>{if(!confirm('حذف فاتورة المشتريات وخصم كمياتها من المخزون؟'))return;const s=store(),v=s.purchases.find(x=>x.id==id);if(!v)return;
 for(const it of v.items){const p=s.products.find(p=>p.id==it.product_id);if(p)p.stock=r2((p.stock||0)-it.qty)}
 s.purchases=s.purchases.filter(x=>x.id!=id);save(s);if(pdEdit&&pdEdit.id==id){pd=null;pdEdit=null}render()};

/* ---------- returns ---------- */
V.returns=function(){const list=D.returns.slice().sort((a,b)=>b.id-a.id);
 return `<h3>مرتجع جديد</h3><p class=hint>مرتجع عميل: بيرجع للمخزون وبينزل من حساب العميل. مرتجع لمورد: بيطلع من المخزون.</p>
 <form onsubmit="retAdd(event)"><select name=type><option value=customer>مرتجع من عميل</option><option value=supplier>مرتجع لمورد</option></select>
 <select name=account_id>${accOpts()}</select><input name=supplier placeholder="اسم المورد (لو مرتجع لمورد)">
 <select name=product_id>${opts('products')}</select><input name=qty type=number step=1 min=1 placeholder="الكمية" required>
 <input name=amount type=number step=0.01 min=0 placeholder="قيمة المرتجع" required><input name=date type=date value="${today}"><input name=note placeholder="ملاحظة"><button class=add>تسجيل</button></form>
 <table><tr><th>التاريخ</th><th>النوع</th><th>الطرف</th><th>المنتج</th><th>الكمية</th><th>القيمة</th><th></th></tr>${list.map(r=>`<tr><td>${r.date}</td><td>${r.type==='customer'?'من عميل':'لمورد'}</td><td>${esc(r.type==='customer'?nm('accounts',r.account_id):(r.supplier||'-'))}</td><td>${esc(nm('products',r.product_id))}</td><td>${n(r.qty)}</td><td>${n(r.amount)}</td><td><button class=x onclick="retDel(${r.id})">×</button></td></tr>`).join('')}</table>`};
window.retAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store(),q=Number(f.qty)||0;if(!q)return;
 const p=s.products.find(x=>x.id==f.product_id);if(!p)return;const cust=f.type==='customer';
 p.stock=r2((p.stock||0)+(cust?q:-q));
 s.returns.push({id:nid(s,'returns'),type:f.type,account_id:cust?Number(f.account_id):0,supplier:cust?'':f.supplier,product_id:p.id,qty:q,amount:Number(f.amount)||0,date:f.date||today,note:f.note||''});save(s);render()};
window.retDel=id=>{if(!confirm('حذف المرتجع وعكس أثره على المخزون؟'))return;const s=store(),r=s.returns.find(x=>x.id==id);if(!r)return;
 const p=s.products.find(x=>x.id==r.product_id);if(p)p.stock=r2((p.stock||0)+(r.type==='customer'?-r.qty:r.qty));
 s.returns=s.returns.filter(x=>x.id!=id);save(s);render()};

/* ---------- payments ---------- */
V.payments=function(){const S=store(),list=D.payments.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const rows=S.accounts.map(a=>({a,L:ledger(S,a.id)})).filter(x=>x.L.invs.length||x.L.pays.length);
 return `<h3>تسجيل تحصيل</h3><form onsubmit="payAdd(event)"><select name=account_id>${accOpts(stmtAcc)}</select><input name=amount type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=date type=date value="${today}"><input name=note placeholder="ملاحظة (رقم إيصال..)"><button class=add>تسجيل</button></form>
 <h3>الأرصدة</h3><table><tr><th>العميل</th><th>الفواتير</th><th>المدفوع</th><th>المرتجعات</th><th>المتبقي</th><th>المتأخر</th><th></th></tr>${rows.map(({a,L})=>{const od=L.overdue.reduce((x,r)=>x+r.rem,0);return `<tr><td>${esc(a.name)}</td><td>${n(L.owed)}</td><td>${n(L.paid)}</td><td>${n(L.ret)}</td><td><b>${n(L.balance)}</b></td><td class="${od?'over':''}">${od?n(od):'-'}</td><td><button class="add sm" onclick="openAlert('statement',${a.id})">كشف</button></td></tr>`}).join('')||'<tr><td colspan=7>مفيش حركة لسه</td></tr>'}</table>
 <h3>آخر التحصيلات</h3><table><tr><th>التاريخ</th><th>العميل</th><th>المبلغ</th><th>ملاحظة</th><th></th></tr>${list.map(p=>`<tr><td>${p.date}</td><td>${esc(nm('accounts',p.account_id))}</td><td>${n(p.amount)}</td><td>${esc(p.note||'')}</td><td><button class=x onclick="del('payments',${p.id})">×</button></td></tr>`).join('')}</table>`};
window.payAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store(),a=Number(f.amount)||0;if(!a)return;
 s.payments.push({id:nid(s,'payments'),account_id:Number(f.account_id),amount:a,date:f.date||today,note:f.note||''});save(s);stmtAcc=Number(f.account_id);render()};

/* ---------- statement ---------- */
let stmtAcc=null;
V.statement=function(){const S=store();if(!stmtAcc||!S.accounts.find(a=>a.id==stmtAcc))stmtAcc=S.accounts[0]?S.accounts[0].id:null;
 const a=S.accounts.find(x=>x.id==stmtAcc);if(!a)return '<p class=hint>ضيف عميل الأول.</p>';
 const L=ledger(S,a.id),T0=TODAY(),cfg=S.cfg;const odT=L.overdue.reduce((x,r)=>x+r.rem,0);
 const ev=[...L.invs.map(v=>({d:v.date,t:'فاتورة '+v.number,debit:v.total,credit:0,id:v.id})),...L.pays.map(p=>({d:p.date,t:'تحصيل'+(p.note?' - '+p.note:''),debit:0,credit:p.amount,id:p.id})),...L.rets.map(r=>({d:r.date,t:'مرتجع',debit:0,credit:r.amount,id:r.id}))].sort((x,y)=>String(x.d).localeCompare(String(y.d)));
 let run=0;const led=ev.map(e=>{run=r2(run+e.debit-e.credit);return `<tr><td>${fdate(e.d)}</td><td>${esc(e.t)}</td><td>${e.debit?n(e.debit):''}</td><td>${e.credit?n(e.credit):''}</td><td>${n(run)}</td></tr>`}).join('');
 return `<div class=noprint><select onchange="stmtAcc=Number(this.value);render()">${accOpts(stmtAcc)}</select> <button class=add onclick="window.print()">طباعة الكشف</button></div>
 <div class=inv-top><div class=inv-co><b>${esc(cfg.company_ar||'')}</b><div>${esc(cfg.company_en||'')}</div></div><div class=inv-ttl>كشف حساب</div></div>
 <div class=inv-line><div>العميل: <b>${esc(a.name)}</b></div><div>المنطقه: ${esc(a.city||'')}</div><div>تليفون: <span dir=ltr>${esc(a.phone||'')}</span></div><div>بتاريخ: ${fdate(T0)}</div></div>
 <div class=cards><div class=card>إجمالي الفواتير<b>${n(L.owed)}</b></div><div class=card>المدفوع<b>${n(L.paid)}</b></div><div class=card>المرتجعات<b>${n(L.ret)}</b></div><div class=card>المتبقي<b class="${L.balance>0?'over':''}">${n(L.balance)}</b></div><div class=card>المتأخر<b class="${odT?'over':''}">${n(odT)}</b></div></div>
 <h3>الفواتير</h3><table><tr><th>رقم</th><th>التاريخ</th><th>الإجمالي</th><th>الاستحقاق</th><th>المسدد</th><th>المتبقي</th><th>الحالة</th></tr>${L.rows.map(r=>{const st=r.rem<=0.005?'مسددة':r.due<T0?`متأخرة ${daysBetween(r.due,T0)} يوم`:'مستحقة قريبًا';return `<tr><td>${esc(r.v.number)}</td><td>${fdate(r.v.date)}</td><td>${n(r.v.total)}</td><td>${fdate(r.due)}</td><td>${n(r.paid)}</td><td>${n(r.rem)}</td><td class="${r.rem>0.005&&r.due<T0?'over':''}">${st}</td></tr>`}).join('')||'<tr><td colspan=7>مفيش فواتير</td></tr>'}</table>
 <h3>حركة الحساب</h3><table><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr>${led||'<tr><td colspan=5>-</td></tr>'}</table>`};

/* ---------- monthly report ---------- */
V.report=function(){const S=store(),m=month;const prodNet=p=>p.price*(1-(p.discount||0)/100);
 const lines=[];
 for(const v of S.invoices){if(String(v.date).slice(0,7)!==m)continue;const k=v.subtotal?v.total/v.subtotal:1;for(const it of v.items)lines.push({p:it.product_id,a:v.account_id,u:it.qty,val:it.total*k})}
 for(const x of S.sales){if(x.invoice_id||String(x.date).slice(0,7)!==m)continue;const p=S.products.find(p=>p.id==x.product_id);lines.push({p:x.product_id,a:x.account_id,u:x.units,val:p?x.units*prodNet(p):0})}
 const sold=lines.reduce((a,l)=>a+l.val,0),units=lines.reduce((a,l)=>a+l.u,0);
 const tgtVal=S.targets.filter(t=>t.month===m).reduce((a,t)=>{const p=S.products.find(p=>p.id==t.product_id);return a+(p?t.units*prodNet(p):0)},0);
 const goal=S.cfg.monthtarget>0?S.cfg.monthtarget:tgtVal;const pct=goal?r2(100*sold/goal):null;
 const collected=S.payments.filter(p=>String(p.date).slice(0,7)===m).reduce((a,p)=>a+p.amount,0);
 const retv=S.returns.filter(r=>r.type==='customer'&&String(r.date).slice(0,7)===m).reduce((a,r)=>a+r.amount,0);
 const byP=S.products.map(p=>{const L=lines.filter(l=>l.p==p.id),tu=S.targets.filter(t=>t.month===m&&t.product_id==p.id).reduce((a,t)=>a+t.units,0),u=L.reduce((a,l)=>a+l.u,0);return{p,u,val:L.reduce((a,l)=>a+l.val,0),tu,pc:tu?r2(100*u/tu):null}}).filter(x=>x.u||x.tu);
 const byA=S.accounts.map(a=>{const L=lines.filter(l=>l.a==a.id);return{a,u:L.reduce((x,l)=>x+l.u,0),val:L.reduce((x,l)=>x+l.val,0),col:S.payments.filter(p=>p.account_id==a.id&&String(p.date).slice(0,7)===m).reduce((x,p)=>x+p.amount,0),bal:ledger(S,a.id).balance}}).filter(x=>x.u||x.col);
 return `<p>الشهر: <input type=month value="${m}" onchange="month=this.value;render()"> <button class="add sm noprint" onclick="window.print()">طباعة</button></p>
 <div class=cards><div class=card>مبيعات الشهر<b>${n(sold)}</b></div><div class=card>الهدف الشهري<b>${goal?n(goal):'-'}</b></div><div class=card>نسبة الإنجاز<b>${pct==null?'-':pct+'%'}</b></div><div class=card>المحصّل<b>${n(collected)}</b></div><div class=card>مرتجعات العملاء<b>${n(retv)}</b></div><div class=card>الوحدات المباعة<b>${n(units)}</b></div></div>
 ${pct!=null?`<div class=panel>الإنجاز: ${bar(Math.min(pct,999))}</div>`:'<p class=hint>اكتب الهدف الشهري من الإعدادات أو ضيف تارجت للمنتجات عشان تشوف النسبة.</p>'}
 <h3>حسب المنتج</h3><table><tr><th>المنتج</th><th>تارجت (وحدات)</th><th>مباع (وحدات)</th><th>القيمة</th><th>%</th></tr>${byP.map(x=>`<tr><td>${esc(x.p.name)}</td><td>${x.tu?n(x.tu):'-'}</td><td>${n(x.u)}</td><td>${n(x.val)}</td><td>${bar(x.pc)}</td></tr>`).join('')||'<tr><td colspan=5>مفيش مبيعات الشهر ده</td></tr>'}</table>
 <h3>حسب المخزن / العميل</h3><table><tr><th>العميل</th><th>الوحدات</th><th>المبيعات</th><th>المحصّل</th><th>الرصيد الحالي</th></tr>${byA.map(x=>`<tr><td>${esc(x.a.name)}</td><td>${n(x.u)}</td><td>${n(x.val)}</td><td>${n(x.col)}</td><td>${n(x.bal)}</td></tr>`).join('')||'<tr><td colspan=5>-</td></tr>'}</table>`};

/* ---------- settings, backup, password ---------- */
V.settings=function(){const c=store().cfg||{};const fl=(k,l,v,t='text',st='')=>`<label class=fl>${l}<input name=${k} type=${t} ${st} value="${esc(v)}"></label>`;
 const prev=localStorage.getItem('salesflow.prev'),lb=localStorage.getItem('salesflow.lastbackup');
 return `<h3>بيانات الفاتورة والإعدادات</h3><form onsubmit="saveCfg(event)">
 ${fl('company_ar','اسم الشركة (عربي)',c.company_ar||'')}${fl('company_en','اسم الشركة (إنجليزي)',c.company_en||'')}${fl('cr','السجل التجاري س.ج',c.cr||'')}${fl('tax','البطاقة الضريبية ب.ض',c.tax||'')}${fl('dist','اسم الموزع',c.dist||'')}
 ${fl('invno','رقم فاتورة البيع الجاية',c.invno||1,'number')}${fl('pinv','رقم فاتورة المشتريات الجاية',c.pinv||1,'number')}
 ${fl('terms','مدة السداد الافتراضية (يوم)',c.terms==null?30:c.terms,'number','min=0')}${fl('expdays','تنبيه الصلاحية قبل (يوم)',c.expdays==null?90:c.expdays,'number','min=1')}${fl('lowstock','تنبيه المخزون القليل عند',c.lowstock==null?10:c.lowstock,'number','min=0')}${fl('backupdays','تذكير النسخة الاحتياطية كل (يوم)',c.backupdays==null?7:c.backupdays,'number','min=1')}${fl('monthtarget','الهدف الشهري (جنيه)',c.monthtarget||'','number','min=0')}
 <button class=add>حفظ</button></form>
 <h3>نسخة احتياطية</h3><div class=panel><p class=hint>بياناتك محفوظة على الجهاز ده بس. خد نسخة بشكل دوري وخزنها (واتساب لنفسك أو درايف). آخر نسخة: ${lb?fdate(lb):'لسه'}.</p>
 <button class=add onclick="backupDl()">⬇ تنزيل نسخة احتياطية</button> <label class="add filebtn">⬆ استرجاع من ملف<input type=file accept=".json,application/json" onchange="restoreFile(event)" hidden></label> ${prev?'<button class="add grey" onclick="restorePrev()">رجوع للبيانات قبل آخر استرجاع</button>':''}</div>
 <h3>كلمة السر</h3><div class=panel><form onsubmit="changePw(event)"><input name=old type=password placeholder="كلمة السر الحالية" required><input name=nw type=password placeholder="كلمة السر الجديدة" minlength=4 required><button class=add>تغيير</button></form><button class="add grey" onclick="lockNow()">🔒 قفل البرنامج دلوقتي</button>
 <p class=hint>الحماية دي عادية: بتمنع الدخول العادي للصفحة، مش حماية قوية ضد حد فاهم تقنيًا.</p></div>
 <h3>أنواع العملاء</h3><p>الأنواع الأساسية: ${Object.values(TY).join('، ')}</p>`+form('ctypes',`<input name=name placeholder="نوع عميل جديد" required>`)+`<table><tr><th>الأنواع المضافة</th><th></th></tr>${D.ctypes.map(c=>`<tr><td>${esc(c.name)}</td><td><button class=x onclick="del('ctypes',${c.id})">×</button></td></tr>`).join('')}</table>`};
window.backupDl=()=>{const s=store(),o={app:'salesflow',version:2,date:new Date().toISOString(),data:s};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='salesflow-backup-'+TODAY()+'.json';document.body.appendChild(a);a.click();a.remove();
 localStorage.setItem('salesflow.lastbackup',TODAY());setTimeout(render,300)};
window.restoreFile=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{let d;try{const o=JSON.parse(r.result);d=o.data||o;if(!Array.isArray(d.products)||!Array.isArray(d.accounts))throw 0}catch(x){alert('الملف ده مش نسخة احتياطية صالحة');return}
 if(!confirm('هيتم استبدال كل البيانات الحالية بالنسخة دي. هتتحفظ نسخة من الحالية للرجوع. متابعة؟'))return;
 localStorage.setItem('salesflow.prev',localStorage.getItem(KEY)||'');localStorage.setItem(KEY,JSON.stringify(d));location.reload()};r.readAsText(f)};
window.restorePrev=()=>{const p=localStorage.getItem('salesflow.prev');if(!p||!confirm('الرجوع للبيانات اللي كانت قبل آخر استرجاع؟'))return;localStorage.setItem(KEY,p);location.reload()};

const PWK='salesflow.pw';
async function sha(s){if(window.crypto&&crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}let h=5381;for(const ch of s)h=((h<<5)+h+ch.charCodeAt(0))>>>0;return 'f'+h}
function rnd(k){const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789',a=new Uint32Array(k);crypto.getRandomValues(a);return[...a].map(x=>A[x%A.length]).join('')}
const pwRec=()=>{try{return JSON.parse(localStorage.getItem(PWK))}catch(e){return null}};
const isUnlocked=()=>sessionStorage.getItem('sf.ok')==='1'||(+localStorage.getItem('sf.ok')||0)>Date.now();
function setUnlocked(rem){if(rem)localStorage.setItem('sf.ok',String(Date.now()+30*864e5));else sessionStorage.setItem('sf.ok','1')}
function gate(mode,extra){$('#nav').innerHTML='';const bc=$('#bc');if(bc)bc.style.display='none';let h='';
 if(mode==='setup')h=`<h2>🔒 حط كلمة سر للبرنامج</h2><p class=hint>هتحتاجها كل ما تفتح البرنامج.</p><form onsubmit="gateSetup(event)"><input name=a type=password placeholder="كلمة السر" minlength=4 required><input name=b type=password placeholder="أعد كتابتها" minlength=4 required><button class=add>حفظ ومتابعة</button></form>`;
 else if(mode==='recov')h=`<h2>✅ تم</h2><p>كود الاسترجاع بتاعك، اكتبه في مكان آمن. لو نسيت كلمة السر هتحتاجه:</p><div class=recov dir=ltr>${esc(extra)}</div><button class=add onclick="boot()">تم، متابعة</button>`;
 else if(mode==='forgot')h=`<h2>نسيت كلمة السر</h2><form onsubmit="gateForgot(event)"><input name=r placeholder="كود الاسترجاع" required dir=ltr><input name=a type=password placeholder="كلمة سر جديدة" minlength=4 required><button class=add>تغيير ودخول</button></form><p><a href="#" onclick="gate('login');return false">رجوع</a></p>`;
 else h=`<h2>🔒 SalesFlow</h2><form onsubmit="gateLogin(event)"><input name=a type=password placeholder="كلمة السر" required autofocus><label class=chk><input type=checkbox name=rem> افتكرني على الجهاز ده ٣٠ يوم</label><button class=add>دخول</button></form>${extra?'<p class=over>'+esc(extra)+'</p>':''}<p><a href="#" onclick="gate(\'forgot\');return false">نسيت كلمة السر</a></p>`;
 $('#app').innerHTML=`<div class=gate>${h}</div>`}
window.gate=gate;
window.gateSetup=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(f.a!==f.b){alert('كلمتين السر مش زي بعض');return}
 const salt=rnd(12),rc=rnd(10);localStorage.setItem(PWK,JSON.stringify({salt,h:await sha(salt+f.a),r:await sha(salt+rc)}));setUnlocked(false);gate('recov',rc)};
window.gateLogin=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),r=pwRec();
 if(await sha(r.salt+f.a)===r.h){setUnlocked(!!f.rem);boot()}else gate('login','كلمة السر غلط')};
window.gateForgot=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),r=pwRec();
 if(await sha(r.salt+f.r.trim().toUpperCase())===r.r){r.h=await sha(r.salt+f.a);localStorage.setItem(PWK,JSON.stringify(r));setUnlocked(false);boot()}else alert('كود الاسترجاع غلط')};
window.changePw=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),r=pwRec();
 if(await sha(r.salt+f.old)!==r.h){alert('كلمة السر الحالية غلط');return}r.h=await sha(r.salt+f.nw);localStorage.setItem(PWK,JSON.stringify(r));alert('تم تغيير كلمة السر');e.target.reset()};
window.lockNow=()=>{sessionStorage.removeItem('sf.ok');localStorage.removeItem('sf.ok');location.reload()};

let booted=false;
function boot(){fixCfg();if(!booted){booted=true;if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 setInterval(()=>digest(false),30*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateBell();digest(false)}})}
 render().then(()=>digest(false))}
if(!pwRec())gate('setup');else if(isUnlocked())boot();else gate('login');
