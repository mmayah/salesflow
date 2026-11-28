const $=s=>document.querySelector(s);
const api=(m,u,b)=>fetch('/api/'+u,{method:m,headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined}).then(r=>r.json());
const ST={lead:'عميل محتمل',visit:'زيارة',proposal:'عرض سعر',negotiation:'تفاوض',won:'تم البيع',lost:'خسارة'};
const TY={hospital:'مستشفى',center:'مركز طبي',clinic:'عيادة',pharmacy:'صيدلية',drugstore:'مخزن أدوية'};
const tabs={dash:'لوحة التحكم',accounts:'العملاء والمستشفيات',pipeline:'الصفقات',sales:'المبيعات',targets:'التارجت',followups:'المتابعات',reps:'المناديب',products:'المنتجات',settings:'الإعدادات'};
let cur=location.hash.slice(1)||'dash',month=new Date().toISOString().slice(0,7),D={};
const n=x=>Number(x).toLocaleString('en',{maximumFractionDigits:2});
const nm=(l,id)=>(D[l].find(x=>x.id==id)||{}).name||'-';
const opts=(l,sel)=>D[l].map(x=>`<option value="${x.id}" ${x.id==sel?'selected':''}>${x.name}</option>`).join('');
const bar=p=>p==null?'-':`<div class=bar><i class="${p<50?'low':p<80?'mid':''}" style="width:${Math.min(p,100)}%"></i></div> ${p}%`;
async function load(){for(const t of['reps','products','accounts','deals','targets','sales','followups','ctypes'])D[t]=await api('GET',t);}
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
accounts(){return form('accounts',`<input name=name placeholder="الاسم" required><select name=type>${Object.entries({...TY,...Object.fromEntries(D.ctypes.map(c=>[c.name,c.name]))}).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><input name=city placeholder="المدينة"><input name=contact placeholder="الشخص المسؤول"><input name=phone placeholder="التليفون"><select name=rep_id>${opts('reps')}</select>`)+
 `<table><tr><th>الاسم</th><th>النوع</th><th>المدينة</th><th>المسؤول</th><th>تليفون</th><th>المندوب</th><th></th></tr>${D.accounts.map(a=>`<tr><td>${a.name}</td><td>${TY[a.type]||a.type}</td><td>${a.city||''}</td><td>${a.contact||''}</td><td>${a.phone||''}</td><td>${nm('reps',a.rep_id)}</td><td><button class=x onclick="del('accounts',${a.id})">×</button></td></tr>`).join('')}</table>`},
pipeline(){return form('deals',`<select name=account_id>${opts('accounts')}</select><select name=product_id>${opts('products')}</select><select name=rep_id>${opts('reps')}</select><input name=units type=number placeholder="الكمية" required><input type=hidden name=created value="${today}">`)+
 `<div class=kanban>${Object.keys(ST).map(s=>`<div class=col><h3>${ST[s]}</h3>${D.deals.filter(d=>d.stage==s).map(d=>`<div class=deal><b>${nm('accounts',d.account_id)}</b><br>${nm('products',d.product_id)} × ${d.units}<br>${nm('reps',d.rep_id)}<select onchange="mv(${d.id},this.value)">${Object.entries(ST).map(([k,v])=>`<option value=${k} ${k==d.stage?'selected':''}>${v}</option>`).join('')}</select></div>`).join('')}</div>`).join('')}</div>`},
sales(){return form('sales',`<select name=rep_id>${opts('reps')}</select><select name=product_id>${opts('products')}</select><select name=account_id>${opts('accounts')}</select><input name=units type=number placeholder="وحدات" required><input name=date type=date value="${today}">`,'تسجيل بيع')+
 `<table><tr><th>التاريخ</th><th>المندوب</th><th>المنتج</th><th>العميل</th><th>وحدات</th><th></th></tr>${D.sales.map(s=>`<tr><td>${s.date}</td><td>${nm('reps',s.rep_id)}</td><td>${nm('products',s.product_id)}</td><td>${nm('accounts',s.account_id)}</td><td>${n(s.units)}</td><td><button class=x onclick="del('sales',${s.id})">×</button></td></tr>`).join('')}</table>`},
targets(){return form('targets',`<select name=rep_id>${opts('reps')}</select><select name=product_id>${opts('products')}</select><input name=month type=month value="${month}"><input name=units type=number placeholder="وحدات التارجت" required>`)+
 `<table><tr><th>الشهر</th><th>المندوب</th><th>المنتج</th><th>وحدات</th><th></th></tr>${D.targets.map(t=>`<tr><td>${t.month}</td><td>${nm('reps',t.rep_id)}</td><td>${nm('products',t.product_id)}</td><td>${n(t.units)}</td><td><button class=x onclick="del('targets',${t.id})">×</button></td></tr>`).join('')}</table>`},
followups(){return form('followups',`<select name=account_id>${opts('accounts')}</select><select name=rep_id>${opts('reps')}</select><input name=due type=date value="${today}"><input name=note placeholder="ملاحظة" required>`)+
 `<table><tr><th>الموعد</th><th>العميل</th><th>المندوب</th><th>ملاحظة</th><th></th></tr>${D.followups.map(f=>`<tr><td class="${!f.done&&f.due<today?'over':''}">${f.due}</td><td>${nm('accounts',f.account_id)}</td><td>${nm('reps',f.rep_id)}</td><td>${f.done?'<s>'+f.note+'</s>':f.note}</td><td>${f.done?'تم':`<button class=add onclick="done(${f.id})">تم</button>`}</td></tr>`).join('')}</table>`},
reps(){return form('reps',`<input name=name placeholder="الاسم" required><input name=region placeholder="المنطقة"><input name=phone placeholder="تليفون">`)+`<table><tr><th>الاسم</th><th>المنطقة</th><th>تليفون</th><th></th></tr>${D.reps.map(r=>`<tr><td>${r.name}</td><td>${r.region||''}</td><td>${r.phone||''}</td><td><button class=x onclick="del('reps',${r.id})">×</button></td></tr>`).join('')}</table>`},
settings(){return `<h3>أنواع العملاء</h3><p>الأنواع الأساسية: ${Object.values(TY).join('، ')}</p>`+form('ctypes',`<input name=name placeholder="نوع عميل جديد" required>`)+`<table><tr><th>الأنواع المضافة</th><th></th></tr>${D.ctypes.map(c=>`<tr><td>${c.name}</td><td><button class=x onclick="del('ctypes',${c.id})">×</button></td></tr>`).join('')}</table>`},
products(){const net=p=>n(p.price*(1-(p.discount||0)/100));return form('products',`<input name=name placeholder="المنتج" required><input name=price type=number step=0.01 placeholder="سعر الجمهور" required><input name=discount type=number step=0.01 min=0 max=100 value=0 placeholder="الخصم %">`)+`<table><tr><th>المنتج</th><th>سعر الجمهور</th><th>الخصم %</th><th>السعر بعد الخصم</th><th></th></tr>${D.products.map(p=>`<tr><td>${p.name}</td><td>${n(p.price)}</td><td>${n(p.discount||0)}</td><td>${net(p)}</td><td><button class=x onclick="del('products',${p.id})">×</button></td></tr>`).join('')}</table>`}};
async function render(){await load();nav();$('#app').innerHTML=await V[cur]()}
render();
