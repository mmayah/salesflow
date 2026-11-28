const $=s=>document.querySelector(s);
/* Browser-only storage: data lives in this device's localStorage (key salesflow.v1) */
const KEY='salesflow.v1',TB=['reps','products','accounts','deals','targets','sales','followups','ctypes'];
const iso=d=>d.toISOString().slice(0,10);
function seed(){const t=new Date(),m=t.toISOString().slice(0,7),d=iso(t),ago=iso(new Date(t-2*864e5));
 const S={_id:{},reps:[],products:[],accounts:[],deals:[],targets:[],sales:[],followups:[],ctypes:[]};
 const A=(k,o)=>{o.id=(S._id[k]=(S._id[k]||0)+1);S[k].push(o)};
 [["هبة","المنوفية"],["أحمد","الغربية"],["كريم","القاهرة"]].forEach(r=>A('reps',{name:r[0],region:r[1],phone:''}));
 [["Oxazolid Tab",108],["Pharmabilast Syrup",44.8],["Azropharm Tab",60.2],["Povixil",85]].forEach(p=>A('products',{name:p[0],price:p[1]}));
 [["مستشفى النحاس التخصصي","hospital","الشهداء","د. مدير المشتريات",1],["مركز طبي نموذجي","center","شبين الكوم","",1],["مستشفى الأمل","hospital","طنطا","",2],["مستشفى النيل","hospital","القاهرة","",3]].forEach(a=>A('accounts',{name:a[0],type:a[1],city:a[2],contact:a[3],phone:'',rep_id:a[4],notes:''}));
 [[1,4,1,200,"negotiation"],[2,4,1,80,"visit"],[3,1,2,300,"proposal"],[4,3,3,120,"lead"],[1,1,1,150,"won"],[3,2,2,60,"lost"]].forEach(x=>A('deals',{account_id:x[0],product_id:x[1],rep_id:x[2],units:x[3],stage:x[4],created:d}));
 [1,2,3].forEach(r=>[[1,900],[2,60],[3,90],[4,100]].forEach(p=>A('targets',{rep_id:r,product_id:p[0],month:m,units:p[1]})));
 [[1,1,1,640],[1,2,2,17],[1,3,1,30],[2,1,3,420],[2,3,3,35],[3,1,4,300],[3,4,4,40]].forEach(x=>A('sales',{rep_id:x[0],product_id:x[1],account_id:x[2],units:x[3],date:d}));
 A('followups',{account_id:1,rep_id:1,due:d,note:'متابعة عرض Povixil',done:0});
 A('followups',{account_id:3,rep_id:2,due:ago,note:'ميعاد زيارة فاتت',done:0});
 return S}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}if(!s){s=seed();localStorage.setItem(KEY,JSON.stringify(s))}return s}
const save=s=>localStorage.setItem(KEY,JSON.stringify(s));
const NUM=['units','price','discount','rep_id','product_id','account_id','done'];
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
window.resetData=()=>{if(confirm('إعادة الداتا التجريبية؟')){localStorage.removeItem(KEY);location.reload()}};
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
