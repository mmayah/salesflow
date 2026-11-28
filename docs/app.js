const $=s=>document.querySelector(s);
/* Local copy in localStorage (key salesflow.v1), synced to Firebase by cloud.js */
const KEY='salesflow.v1';
const TB=['reps','products','accounts','deals','targets','sales','followups','ctypes','invoices','stockmoves'];
const iso=d=>d.toISOString().slice(0,10);
function seed(){const t=new Date(),m=t.toISOString().slice(0,7),d=iso(t),ago=iso(new Date(t-2*864e5));
 const S={_id:{},reps:[],products:[],accounts:[],deals:[],targets:[],sales:[],followups:[],ctypes:[],invoices:[],stockmoves:[],
  cfg:{company_ar:'جامافارم',company_en:'GAMA PHARM',cr:'98164',tax:'750-861-574',dist:'محمد نصر',invno:3001}};
 const A=(k,o)=>{o.id=(S._id[k]=(S._id[k]||0)+1);S[k].push(o)};
 [["هبة","المنوفية"],["أحمد","الغربية"],["كريم","القاهرة"]].forEach(r=>A('reps',{name:r[0],region:r[1],phone:''}));
 [["بيتبول كريم مساج",60,0,180,"2026-11","003"],["Oxazolid Tab",108,0,300,"2027-03","OX-118"],["Pharmabilast Syrup",44.8,0,150,"2026-12","PH-77"],["Azropharm Tab",60.2,0,90,"2027-01","AZ-31"],["Povixil",85,0,60,"2026-10","PV-09"]]
  .forEach(p=>A('products',{name:p[0],price:p[1],discount:p[2],stock:p[3],expiry:p[4],batch:p[5]}));
 [["مستشفى النحاس التخصصي","hospital","الشهداء","د. مدير المشتريات","",1],["مركز طبي نموذجي","center","شبين الكوم","","",1],["مستشفى الأمل","hospital","طنطا","","",2],["مستشفى النيل","hospital","القاهرة","","",3],["مخزن المؤسسين","drugstore","اشمون","","01023909945",1],["صيدلية النور","pharmacy","شبين الكوم","","",1]]
  .forEach(a=>A('accounts',{name:a[0],type:a[1],city:a[2],contact:a[3],phone:a[4],rep_id:a[5],notes:''}));
 [[1,4,1,200,"negotiation"],[2,4,1,80,"visit"],[3,1,2,300,"proposal"],[4,3,3,120,"lead"],[1,1,1,150,"won"],[3,2,2,60,"lost"]].forEach(x=>A('deals',{account_id:x[0],product_id:x[1],rep_id:x[2],units:x[3],stage:x[4],created:d}));
 [1,2,3].forEach(r=>[[1,900],[2,60],[3,90],[4,100]].forEach(p=>A('targets',{rep_id:r,product_id:p[0],month:m,units:p[1]})));
 [[1,1,1,640],[1,2,2,17],[1,3,1,30],[2,1,3,420],[2,3,3,35],[3,1,4,300],[3,4,4,40]].forEach(x=>A('sales',{rep_id:x[0],product_id:x[1],account_id:x[2],units:x[3],date:d}));
 A('followups',{account_id:1,rep_id:1,due:d,note:'متابعة عرض Povixil',done:0});
 A('followups',{account_id:3,rep_id:2,due:ago,note:'ميعاد زيارة فاتت',done:0});
 A('invoices',{number:'3000',date:d,account_id:5,rep_id:1,dist:'محمد نصر',discount:28,subtotal:10800,total:7776,note:'',
  items:[{product_id:1,qty:180,price:60,expiry:'2026-11',batch:'003',total:10800}],sales_ids:[]});
 return S}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=seed();localStorage.setItem(KEY,JSON.stringify(s))}
 for(const t of TB)if(!s[t])s[t]=[];
 if(!s._id)s._id={};if(!s.cfg)s.cfg={company_ar:'',company_en:'',cr:'',tax:'',dist:'',invno:1};
 return s}
const save=s=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('salesflow.mt',String(Date.now()));localStorage.setItem('salesflow.dirty','1');if(window.cloudPush)cloudPush()};
const NUM=['units','price','discount','rep_id','product_id','account_id','done','stock','qty'];
const clean=b=>{const o={};for(const k in b){o[k]=NUM.includes(k)&&b[k]!==''?Number(b[k]):b[k]}return o};
function report(month){const S=store(),reps={};
 for(const r of S.reps)for(const p of S.products){
  const tu=S.targets.filter(t=>t.rep_id==r.id&&t.product_id==p.id&&t.month==month).reduce((a,t)=>a+t.units,0);
  const au=S.sales.filter(s=>s.rep_id==r.id&&s.product_id==p.id&&String(s.date).slice(0,7)==month).reduce((a,s)=>a+s.units,0);
  if(!tu&&!au)continue;
  const x=reps[r.id]=reps[r.id]||{rep:r.name,lines:[],target_value:0,ach_value:0,target_units:0,ach_units:0};
  const np=p.price*(1-(p.discount||0)/100),tv=tu*np,av=au*np;
  x.lines.push({product:p.name,price:+np.toFixed(2),target_units:tu,ach_units:au,target_value:+tv.toFixed(2),ach_value:+av.toFixed(2),pct:tu?+(100*au/tu).toFixed(2):null});
  x.target_value+=tv;x.ach_value+=av;x.target_units+=tu;x.ach_units+=au}
 const out=Object.values(reps);
 for(const r of out){r.target_value=+r.target_value.toFixed(2);r.ach_value=+r.ach_value.toFixed(2);r.pct=r.target_value?+(100*r.ach_value/r.target_value).toFixed(2):null}
 const tv=out.reduce((a,r)=>a+r.target_value,0),av=out.reduce((a,r)=>a+r.ach_value,0);
 const pm={};for(const d of S.deals){const p=S.products.find(p=>p.id==d.product_id);const e=pm[d.stage]=pm[d.stage]||{stage:d.stage,n:0,value:0};e.n++;e.value+=d.units*(p?p.price*(1-(p.discount||0)/100):0)}
 return{month,reps:out,total:{target_value:+tv.toFixed(2),ach_value:+av.toFixed(2),pct:tv?+(100*av/tv).toFixed(2):null},pipeline:Object.values(pm),overdue_followups:S.followups.filter(f=>!f.done&&f.due<iso(new Date())).length}}
const api=async(m,u,b)=>{const [path,qs]=u.split('?');const [t,id]=path.split('/');
 if(t==='report')return report(new URLSearchParams(qs).get('month'));
 const S=store();
 S[t]=S[t]||[];if(m==='GET')return S[t].slice().sort((a,b)=>b.id-a.id);
 if(m==='POST'){const o=clean(b);o.id=(S._id[t]=(S._id[t]||0)+1);S[t].push(o);save(S);return{id:o.id}}
 const i=S[t].findIndex(x=>x.id==id);
 if(m==='PUT'&&i>=0){Object.assign(S[t][i],clean(b));save(S);return{ok:true}}
 if(m==='DELETE'){S[t]=S[t].filter(x=>x.id!=id);save(S);return{ok:true}}
 return{ok:false}};
const ST={lead:'عميل محتمل',visit:'زيارة',proposal:'عرض سعر',negotiation:'تفاوض',won:'تم البيع',lost:'خسارة'};
const TY={hospital:'مستشفى',center:'مركز طبي',clinic:'عيادة',pharmacy:'صيدلية',drugstore:'مخزن أدوية'};
const tabs={dash:'لوحة التحكم',accounts:'العملاء',pipeline:'الصفقات',sales:'المبيعات',invoices:'الفواتير',stock:'المخزون',targets:'التارجت',followups:'المتابعات',reps:'المناديب',products:'المنتجات',settings:'الإعدادات'};
let cur=location.hash.slice(1)||'dash',month=new Date().toISOString().slice(0,7),D={},draft=null;
const n=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:2});
const nm=(l,id)=>(D[l].find(x=>x.id==id)||{}).name||'-';
const opts=(l,sel)=>D[l].map(x=>`<option value="${x.id}" ${x.id==sel?'selected':''}>${x.name}</option>`).join('');
const accOpts=sel=>D.accounts.map(x=>`<option value="${x.id}" ${x.id==sel?'selected':''}>${x.name} - ${TY[x.type]||x.type}</option>`).join('');
const bar=p=>p==null?'-':`<div class=bar><i class="${p<50?'low':p<80?'mid':''}" style="width:${Math.min(p,100)}%"></i></div> ${p}%`;
async function load(){for(const t of['reps','products','accounts','deals','targets','sales','followups','ctypes','invoices'])D[t]=await api('GET',t);}
function nav(){$('#nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<button class="${k==cur?'on':''}" onclick="go('${k}')">${v}</button>`).join('')}
window.go=k=>{cur=k;location.hash=k;render()};
window.del=async(t,id)=>{if(confirm('حذف؟')){await api('DELETE',t+'/'+id);render()}};
window.add=async(e,t)=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));await api('POST',t,b);render()};
window.mv=async(id,s)=>{await api('PUT','deals/'+id,{stage:s});render()};
window.done=async id=>{await api('PUT','followups/'+id,{done:1});render()};
function form(t,fields,btn='إضافة'){return `<form onsubmit="add(event,'${t}')">${fields}<button class=add>${btn}</button></form>`}
const today=new Date().toISOString().slice(0,10);
const V={
async dash(){const r=await api('GET','report?month='+month);
 return `<div class=cards><div class=card>التارجت (قيمة)<b>${n(r.total.target_value)}</b></div><div class=card>المحقق (قيمة)<b>${n(r.total.ach_value)}</b></div>
 <div class=card>نسبة الإنجاز<b>${r.total.pct??'-'}%</b></div><div class=card>متابعات متأخرة<b class=over>${r.overdue_followups}</b></div></div>
 <p>الشهر: <input type=month value="${month}" onchange="month=this.value;render()"></p>
 ${r.reps.map(x=>`<h3>${x.rep}: ${bar(x.pct)}</h3><table><tr><th>المنتج</th><th>السعر بعد الخصم</th><th>تارجت (وحدات)</th><th>محقق (وحدات)</th><th>تارجت (قيمة)</th><th>محقق (قيمة)</th><th>%</th></tr>
 ${x.lines.map(l=>`<tr><td>${l.product}</td><td>${n(l.price)}</td><td>${n(l.target_units)}</td><td>${n(l.ach_units)}</td><td>${n(l.target_value)}</td><td>${n(l.ach_value)}</td><td>${bar(l.pct)}</td></tr>`).join('')}
 <tr><th>الإجمالي</th><th></th><th>${n(x.target_units)}</th><th>${n(x.ach_units)}</th><th>${n(x.target_value)}</th><th>${n(x.ach_value)}</th><th>${x.pct??'-'}%</th></tr></table>`).join('')}
 <div class=panel><b>قيمة الصفقات حسب المرحلة</b>${r.pipeline.map(p=>`<div>${ST[p.stage]}: ${p.n} صفقة, ${n(p.value)} جنيه</div>`).join('')}</div>`},
accounts(){return form('accounts',`<input name=name placeholder="الاسم" required><select name=type>${Object.entries({...TY,...Object.fromEntries(D.ctypes.map(c=>[c.name,c.name]))}).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><input name=city placeholder="المنطقة"><input name=contact placeholder="الشخص المسؤول"><input name=phone placeholder="التليفون"><select name=rep_id>${opts('reps')}</select>`)+
 `<table><tr><th>الاسم</th><th>النوع</th><th>المنطقة</th><th>المسؤول</th><th>تليفون</th><th>المندوب</th><th></th></tr>${D.accounts.map(a=>`<tr><td>${a.name}</td><td>${TY[a.type]||a.type}</td><td>${a.city||''}</td><td>${a.contact||''}</td><td>${a.phone||''}</td><td>${nm('reps',a.rep_id)}</td><td><button class=x onclick="del('accounts',${a.id})">×</button></td></tr>`).join('')}</table>`},
pipeline(){return form('deals',`<select name=account_id>${opts('accounts')}</select><select name=product_id>${opts('products')}</select><select name=rep_id>${opts('reps')}</select><input name=units type=number placeholder="الكمية" required><input type=hidden name=created value="${today}">`)+
 `<div class=kanban>${Object.keys(ST).map(s=>`<div class=col><h3>${ST[s]}</h3>${D.deals.filter(d=>d.stage==s).map(d=>`<div class=deal><b>${nm('accounts',d.account_id)}</b><br>${nm('products',d.product_id)} × ${d.units}<br>${nm('reps',d.rep_id)}<select onchange="mv(${d.id},this.value)">${Object.entries(ST).map(([k,v])=>`<option value=${k} ${k==d.stage?'selected':''}>${v}</option>`).join('')}</select></div>`).join('')}</div>`).join('')}</div>`},
sales(){return form('sales',`<select name=rep_id>${opts('reps')}</select><select name=product_id>${opts('products')}</select><select name=account_id>${opts('accounts')}</select><input name=units type=number placeholder="وحدات" required><input name=date type=date value="${today}">`,'تسجيل بيع')+
 `<table><tr><th>التاريخ</th><th>المندوب</th><th>المنتج</th><th>العميل</th><th>وحدات</th><th></th></tr>${D.sales.map(s=>`<tr><td>${s.date}</td><td>${nm('reps',s.rep_id)}</td><td>${nm('products',s.product_id)}</td><td>${nm('accounts',s.account_id)}</td><td>${n(s.units)}</td><td><button class=x onclick="del('sales',${s.id})">×</button></td></tr>`).join('')}</table>`},
targets(){return form('targets',`<select name=rep_id>${opts('reps')}</select><select name=product_id>${opts('products')}</select><input name=month type=month value="${month}"><input name=units type=number placeholder="وحدات التارجت" required>`)+
 `<table><tr><th>الشهر</th><th>المندوب</th><th>المنتج</th><th>وحدات</th><th></th></tr>${D.targets.map(t=>`<tr><td>${t.month}</td><td>${nm('reps',t.rep_id)}</td><td>${nm('products',t.product_id)}</td><td>${n(t.units)}</td><td><button class=x onclick="del('targets',${t.id})">×</button></td></tr>`).join('')}</table>`},
followups(){return form('followups',`<select name=account_id>${opts('accounts')}</select><select name=rep_id>${opts('reps')}</select><input name=due type=date value="${today}"><input name=note placeholder="ملاحظة" required>`)+
 `<table><tr><th>الموعد</th><th>العميل</th><th>المندوب</th><th>ملاحظة</th><th></th></tr>${D.followups.map(f=>`<tr><td class="${!f.done&&f.due<today?'over':''}">${f.due}</td><td>${nm('accounts',f.account_id)}</td><td>${nm('reps',f.rep_id)}</td><td>${f.done?'<s>'+f.note+'</s>':f.note}</td><td>${f.done?'تم':`<button class=add onclick="done(${f.id})">تم</button>`}</td></tr>`).join('')}</table>`},
reps(){return form('reps',`<input name=name placeholder="الاسم" required><input name=region placeholder="المنطقة"><input name=phone placeholder="تليفون">`)+`<table><tr><th>الاسم</th><th>المنطقة</th><th>تليفون</th><th></th></tr>${D.reps.map(r=>`<tr><td>${r.name}</td><td>${r.region||''}</td><td>${r.phone||''}</td><td><button class=x onclick="del('reps',${r.id})">×</button></td></tr>`).join('')}</table>`},
settings(){const c=store().cfg||{};
 return `<h3>بيانات الفاتورة</h3><p class=hint>البيانات دي بتظهر في هيدر كل فاتورة.</p>
 <form onsubmit="saveCfg(event)"><input name=company_ar placeholder="اسم الشركة (عربي)" value="${c.company_ar||''}"><input name=company_en placeholder="اسم الشركة (إنجليزي)" value="${c.company_en||''}"><input name=cr placeholder="السجل التجاري س.ج" value="${c.cr||''}"><input name=tax placeholder="البطاقة الضريبية ب.ض" value="${c.tax||''}"><input name=dist placeholder="اسم الموزع" value="${c.dist||''}"><input name=invno type=number placeholder="رقم الفاتورة التالي" value="${c.invno||1}"><button class=add>حفظ البيانات</button></form>
 <h3>أنواع العملاء</h3><p>الأنواع الأساسية: ${Object.values(TY).join('، ')}</p>`+form('ctypes',`<input name=name placeholder="نوع عميل جديد" required>`)+`<table><tr><th>الأنواع المضافة</th><th></th></tr>${D.ctypes.map(c=>`<tr><td>${c.name}</td><td><button class=x onclick="del('ctypes',${c.id})">×</button></td></tr>`).join('')}</table>`},
products(){const net=p=>n(p.price*(1-(p.discount||0)/100));
 return form('products',`<input name=name placeholder="المنتج" required><input name=price type=number step=0.01 placeholder="سعر الجمهور" required><input name=discount type=number step=0.01 min=0 max=100 value=0 placeholder="الخصم %"><input name=stock type=number step=1 placeholder="المخزون"><input name=expiry placeholder="الصلاحية (مثال 2029-11)" pattern="[0-9]{4}-[0-9]{2}"><input name=batch placeholder="التشغيلة">`)+
 `<table><tr><th>المنتج</th><th>سعر الجمهور</th><th>الخصم %</th><th>بعد الخصم</th><th>المخزون</th><th>الصلاحية</th><th>التشغيلة</th><th></th></tr>${D.products.map(p=>`<tr><td>${p.name}</td><td>${n(p.price)}</td><td>${n(p.discount||0)}</td><td>${net(p)}</td><td class="${(p.stock||0)<=0?'over':''}">${n(p.stock||0)}</td><td>${p.expiry||''}</td><td>${p.batch||''}</td><td><button class=x onclick="del('products',${p.id})">×</button></td></tr>`).join('')}</table>`},
stock(){const low=D.products.filter(p=>(p.stock||0)<=10);
 const warn=low.length?'<div class=panel><b class=over>مخزون قليل أو خلص: </b>'+low.map(p=>p.name+' ('+n(p.stock||0)+')').join('، ')+'</div>':'';
 const rows=D.products.map(p=>`<tr><td>${p.name}</td><td class="${(p.stock||0)<=10?'over':''}">${n(p.stock||0)}</td><td>${p.expiry||''}</td><td>${p.batch||''}</td></tr>`).join('');
 return `<h3>إضافة مخزون</h3>
 <form onsubmit="stockMove(event)"><select name=product_id>${opts('products')}</select><input name=qty type=number step=1 placeholder="الكمية" required>
 <select name=dir><option value=in>توريد (+)</option><option value=out>صرف (-)</option></select>
 <input name=expiry placeholder="الصلاحية (مثال 2029-11)" pattern="[0-9]{4}-[0-9]{2}"><input name=batch placeholder="التشغيلة"><input name=note placeholder="ملاحظة"><button class=add>حفظ الحركة</button></form>
 ${warn}
 <table><tr><th>المنتج</th><th>المخزون</th><th>الصلاحية</th><th>التشغيلة</th></tr>${rows}</table>`},
invoices(){const list=D.invoices.slice().sort((a,b)=>b.id-a.id);
 const cfg=store().cfg||{};
 const d=draft=draft||{account_id:D.accounts[0]?D.accounts[0].id:'',rep_id:D.reps[0]?D.reps[0].id:'',dist:cfg.dist||'',date:today,discount:0,items:[],reg:true,pend:{}};if(!d.pend)d.pend={};
 const sub=+d.items.reduce((a,i)=>a+i.total,0).toFixed(2),disc=+(sub*(+d.discount||0)/100).toFixed(2),tot=+(sub-disc).toFixed(2);
 const itemRows=d.items.map((it,i)=>`<tr><td>${nm('products',it.product_id)}</td><td>${n(it.qty)}</td><td>${it.expiry||''}</td><td>${it.batch||''}</td><td>${n(it.price)}</td><td>${n(it.total)}</td><td><button class=x onclick="rmItem(${i})">×</button></td></tr>`).join('');
 const draftHtml = d.items.length
  ? `<table><tr><th>الصنف</th><th>العدد</th><th>الصلاحية</th><th>التشغيلة</th><th>السعر</th><th>الإجمالي</th><th></th></tr>${itemRows}</table>
 <div class=panel><div>الإجمالي قبل الخصم: <b>${n(sub)}</b></div><div>الخصم (${n(d.discount)}%): <b>${n(disc)}</b></div><div>إجمالي الفاتورة: <b>${n(tot)}</b></div></div>
 <p><label><input type=checkbox ${d.reg?'checked':''} onchange="setDraft('reg',this.checked)"> تسجيلها في المبيعات كمان</label></p>
 <button class=add onclick="saveInv()">حفظ وطباعة</button>`
  : '<p class=hint>ضيف الأصناف الأول.</p>';
 return `<h3>فاتورة جديدة</h3>
 <form onsubmit="return false">
 <select onchange="setDraft('account_id',this.value)">${accOpts(d.account_id)}</select>
 <input value="${d.dist||''}" placeholder="الموزع" onchange="setDraft('dist',this.value)">
 <input type=date value="${d.date}" onchange="setDraft('date',this.value)">
 <input type=number step=0.01 min=0 max=100 value="${d.discount}" placeholder="الخصم %" onchange="setDraft('discount',this.value)">
 <select onchange="setDraft('rep_id',this.value)">${opts('reps',d.rep_id)}</select>
 <label class=fl>مدة السداد (يوم)<input type=number min=0 value="${d.terms==null?(cfg.terms==null?30:cfg.terms):d.terms}" onchange="setDraft('terms',this.value)"></label>
 <label class=fl>المدفوع الآن (اختياري)<input type=number step=0.01 min=0 value="${d.paid||''}" onchange="setDraft('paid',this.value)"></label>
 </form>
 <form onsubmit="addItem(event)"><select name=product_id onchange="pickPrice(this.value)">${opts('products',d.pend.product_id)}</select>
 <input name=qty type=number step=1 placeholder="العدد" value="${d.pend.qty||''}" required oninput="pend('qty',this.value)">
 <input id=iprice name=price type=number step=0.01 placeholder="سعر الجمهور" value="${d.pend.price||''}" oninput="pend('price',this.value)">
 <input id=iexp name=expiry placeholder="الصلاحية (مثال 2029-11)" pattern="[0-9]{4}-[0-9]{2}" value="${d.pend.expiry||''}" oninput="pend('expiry',this.value)">
 <input id=ibatch name=batch placeholder="التشغيلة" value="${d.pend.batch||''}" oninput="pend('batch',this.value)">
 <button class=add>إضافة صنف</button></form>
 ${draftHtml}
 <h3>الفواتير</h3>
 ${list.map(v=>`<div class=invrow><span class=no>${v.number}</span><span class=m>${nm('accounts',v.account_id)}<br><small>${v.date}</small></span><b>${n(v.total)}</b><button class="add sm" onclick="go('inv-${v.id}')">عرض</button><button class=x onclick="delInv(${v.id})">×</button></div>`).join('')}`},
inv(id){const S=store(),v=S.invoices.find(x=>x.id==id);if(!v)return '<p>الفاتورة غير موجودة</p>';
 const a=S.accounts.find(x=>x.id==v.account_id)||{},cfg=S.cfg||{};
 const rows=v.items.map((it,i)=>{const p=S.products.find(p=>p.id==it.product_id)||{};
  return `<tr><td>${i+1}</td><td>${p.name||'-'}</td><td>${n(it.qty)}</td><td>${it.expiry||''}</td><td>${it.batch||''}</td><td>${n(it.price)}</td><td>${n(it.total)}</td></tr>`}).join('');
 const disc=+(v.subtotal-v.total).toFixed(2),dt=String(v.date).split('-');
 const ds=dt.length===3?dt[2]+'/'+dt[1]+'/'+dt[0]:v.date;
 return `<div class=noprint><button class=add onclick="window.print()">طباعة الفاتورة</button> <button class="add grey" onclick="go('invoices')">رجوع</button></div>
 <div class=inv>
  <div class=inv-top><div class=inv-co><b>${cfg.company_ar||''}</b><div>${cfg.company_en||''}</div><div>س . ج : <span dir=ltr>${cfg.cr||''}</span></div><div>ب ض : <span dir=ltr>${cfg.tax||''}</span></div>${cfg.address?`<div>العنوان : ${String(cfg.address).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))}</div>`:''}</div><div class=inv-ttl>فاتورة</div></div>
  <div class=inv-line><div>فاتوره رقم : <b dir=ltr>${v.number}</b></div><div>التاريخ : ${ds}</div><div>الموزع : ${v.dist||cfg.dist||''}</div></div>
  <div class=inv-line><div>إسم العميل : <b>${a.name||''}</b></div><div>المنطقه : ${a.city||''}</div><div>رقم تليفون : <span dir=ltr>${a.phone||''}</span></div></div>
  <table class=inv-tbl><thead><tr><th>م</th><th>إسم الصنف</th><th>العدد</th><th>تاريخ الصلاحيه</th><th>التشغيله</th><th>سعر الجمهور</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
  <div class=inv-tot><div><span>الاجمالي قبل الخصم :</span><b>${n(v.subtotal)}</b></div><div><span>اجمالي خصم الصنف :</span><b>${n(v.discount)} %</b></div><div class=grand><span>اجمالي الفاتوره :</span><b>${n(v.total)}</b></div></div>
  <div class=inv-note>استلمت البضاعه المذكوره عاليه بحاله جيده وانا مسئول عن سداد قيمتها للشركه</div>
  <div class=inv-sign><div>المستلم<br>.................</div><div>التوقيع<br>.................</div></div>
 </div>`}};
window.setDraft=(k,v)=>{draft=draft||{};draft[k]=k==='discount'?Number(v)||0:v;if(k==='discount'&&draft.items.length)render()};
window.pend=(k,v)=>{if(draft)draft.pend[k]=v};
window.pickPrice=id=>{if(!draft)return;const p=D.products.find(x=>x.id==id);draft.pend.product_id=id;if(p){draft.pend.price=p.price;if(!draft.pend.expiry)draft.pend.expiry=p.expiry||'';if(!draft.pend.batch)draft.pend.batch=p.batch||''}const a=$('#iprice'),b=$('#iexp'),c=$('#ibatch');if(a)a.value=draft.pend.price;if(b)b.value=draft.pend.expiry||'';if(c)c.value=draft.pend.batch||''};
window.addItem=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const p=D.products.find(x=>x.id==f.product_id)||{};
 const qty=Number(f.qty)||0,price=f.price===''?(p.price||0):Number(f.price);
 if(!qty){alert('اكتب العدد');return}
 draft.items.push({product_id:Number(f.product_id),qty,price,expiry:f.expiry||p.expiry||'',batch:f.batch||p.batch||'',total:+(qty*price).toFixed(2)});
 draft.pend={};render()};
window.rmItem=i=>{draft.items.splice(i,1);render()};
window.saveInv=()=>{const d=draft;if(!d||!d.items.length){alert('ضيف صنف واحد على الأقل');return}
 const sub=+d.items.reduce((a,i)=>a+i.total,0).toFixed(2),disc=+(sub*(+d.discount||0)/100).toFixed(2),tot=+(sub-disc).toFixed(2);
 const s=store(),id=(s._id.invoices=(s._id.invoices||0)+1);
 const num=Number(s.cfg.invno||1);
 const inv={id,number:String(num),date:d.date,at:new Date().toISOString(),account_id:Number(d.account_id),rep_id:Number(d.rep_id),dist:d.dist||'',discount:+d.discount||0,subtotal:sub,total:tot,items:d.items,note:'',sales_ids:[]};
 s.cfg.invno=num+1;
 for(const it of d.items){const p=s.products.find(p=>p.id==it.product_id);if(p)p.stock=+(((p.stock||0)-it.qty).toFixed(2))}
 if(d.reg)for(const it of d.items){const sid=(s._id.sales=(s._id.sales||0)+1);
  s.sales.push({id:sid,rep_id:inv.rep_id,product_id:it.product_id,account_id:inv.account_id,units:it.qty,date:inv.date,invoice_id:id});inv.sales_ids.push(sid)}
 s.invoices.push(inv);save(s);draft=null;cur='inv-'+id;location.hash=cur;render()};
window.delInv=id=>{if(!confirm('حذف الفاتورة وإرجاع المخزون؟'))return;const s=store(),v=s.invoices.find(x=>x.id==id);if(!v)return;
 for(const it of v.items){const p=s.products.find(p=>p.id==it.product_id);if(p)p.stock=+(((p.stock||0)+it.qty).toFixed(2))}
 if(v.sales_ids&&v.sales_ids.length)s.sales=s.sales.filter(x=>!v.sales_ids.includes(x.id));
 s.invoices=s.invoices.filter(x=>x.id!=id);save(s);render()};
window.stockMove=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 const p=s.products.find(x=>x.id==f.product_id);if(!p)return;const q=Number(f.qty)||0;if(!q){alert('اكتب الكمية');return}
 p.stock=+(((p.stock||0)+(f.dir==='out'?-q:q)).toFixed(2));
 if(f.expiry)p.expiry=f.expiry;if(f.batch)p.batch=f.batch;
 const id=(s._id.stockmoves=(s._id.stockmoves||0)+1);
 s.stockmoves.push({id,product_id:p.id,qty:f.dir==='out'?-q:q,date:today,note:f.note||''});save(s);render()};
window.saveCfg=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 Object.assign(s.cfg,{company_ar:f.company_ar||'',company_en:f.company_en||'',cr:f.cr||'',tax:f.tax||'',address:f.address||'',dist:f.dist||'',invno:Number(f.invno)||1,pinv:Number(f.pinv)||1,terms:f.terms===''?30:Number(f.terms),expdays:f.expdays===''?90:Number(f.expdays),lowstock:f.lowstock===''?10:Number(f.lowstock),backupdays:f.backupdays===''?7:Number(f.backupdays),monthtarget:Number(f.monthtarget)||0});save(s);render()};
async function render(){await load();nav();
 $('#app').innerHTML=cur.indexOf('inv-')===0?V.inv(cur.slice(4)):await V[cur]();
 window.scrollTo(0,0)}
