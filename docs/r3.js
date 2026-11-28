/* SalesFlow round 3: visits + reminders, customer pricing, search, charts, CSV export, invoice share */
TB.push('visits','accprices');
const nowDay=()=>iso(new Date());
const accDisc=a=>+((a&&a.discount)||0);
const dstr=k=>k===1?'يوم':k===2?'يومين':(k>=3&&k<=10)?k+' أيام':k+' يوم';
function specPrice(S,accId,prodId){const x=(S.accprices||[]).find(p=>p.account_id==accId&&p.product_id==prodId);return x?+x.price:null}
function waPhone(p){let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.indexOf('00')===0)d=d.slice(2);if(d[0]==='0')d='20'+d.slice(1);else if(d.length===10&&d[0]==='1')d='20'+d;return d}
function shareText(t){if(navigator.share){navigator.share({text:t}).catch(()=>{window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')})}else window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')}
function dlCsv(name,rows){const csv='\ufeff'+rows.map(r=>r.map(c=>{const s=String(c==null?'':c).replace(/\s+/g,' ').trim();return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},400)}
function r3Lines(S,m){const out=[];
 for(const v of S.invoices){if(String(v.date).slice(0,7)!==m)continue;const k=v.subtotal?v.total/v.subtotal:1;for(const it of v.items)out.push({p:it.product_id,a:v.account_id,u:it.qty,val:it.total*k})}
 for(const x of S.sales){if(x.invoice_id||String(x.date).slice(0,7)!==m)continue;const p=S.products.find(p=>p.id==x.product_id);out.push({p:x.product_id,a:x.account_id,u:x.units,val:p?x.units*p.price*(1-(p.discount||0)/100):0})}
 return out}

/* ---------- load new tables ---------- */
const _load3=window.load;
window.load=async function(){await _load3();for(const t of['visits','accprices'])D[t]=await api('GET',t)};

/* ---------- tabs order ---------- */
const ORDER3={dash:'لوحة التحكم',alerts:'الإشعارات',visits:'الزيارات',accounts:'العملاء',invoices:'الفواتير',purchases:'المشتريات',returns:'المرتجعات',payments:'التحصيل',statement:'كشف حساب',stock:'المخزون',products:'المنتجات',sales:'المبيعات',report:'التقرير الشهري',targets:'التارجت',pipeline:'الصفقات',followups:'المتابعات',reps:'المناديب',settings:'الإعدادات'};
for(const k in tabs)delete tabs[k];Object.assign(tabs,ORDER3);

/* ---------- visits ---------- */
const PURP={visit:'زيارة دورية',follow:'متابعة',offer:'عرض سعر',collect:'تحصيل',complain:'شكوى',other:'أخرى'};
V.visits=function(){const S=store(),T0=nowDay();
 const list=D.visits.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const up=D.visits.filter(v=>!v.done&&v.next).sort((a,b)=>String(a.next).localeCompare(String(b.next)));
 const upHtml=up.length?`<div class=panel><b>زيارات جاية</b>${up.map(v=>{const a=S.accounts.find(x=>x.id==v.account_id)||{};const d=daysBetween(T0,v.next);
  return `<div class="al ${d<0?'red':'amber'}">${d<0?'⚠️ فايتة من '+dstr(-d):'بعد '+dstr(d)} - ${esc(a.name||'')} <small>${fdate(v.next)}</small></div>`}).join('')}</div>`:'';
 return `<h3>تسجيل زيارة</h3><p class=hint>سجل كل زيارة للعميل، وحدد ميعاد الزيارة الجاية. البرنامج هيفكرك في الجرس والإشعارات.</p>
 <form onsubmit="visitAdd(event)"><select name=account_id>${accOpts()}</select><select name=rep_id>${opts('reps')}</select>
 <label class=fl>تاريخ الزيارة<input name=date type=date value="${T0}" required></label>
 <label class=fl>نوع الزيارة<select name=purpose>${Object.entries(PURP).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <label class=fl>ميعاد الزيارة الجاية<input name=next type=date></label>
 <input name=note placeholder="ملخص الزيارة / الاتفاق">
 <input type=hidden name=lat><input type=hidden name=lng><input type=hidden name=acc><input type=hidden name=gtime>
 <div class=panel id=locbox><button type=button class="add sm" onclick="visitLoc()">📍 تسجيل موقعي الحالي</button> <span id=locst class=hint>لسه ما اتسجلش (هيتسجل تلقائي عند الحفظ لو الموقع مفتوح)</span></div>
 <button class=add>تسجيل الزيارة</button></form>
 ${upHtml}
 <h3>كل الزيارات (${list.length})</h3>
 ${list.map(v=>{const a=S.accounts.find(x=>x.id==v.account_id)||{};const late=!v.done&&v.next&&v.next<=T0;
  return `<div class="invrow vcard"><span class=no>🗓️</span><span class=m><b>${esc(a.name||'')}</b> <small>${PURP[v.purpose]||v.purpose||''}</small><br><small>${fdate(v.date)}${v.note?' — '+esc(v.note):''}</small>${v.next?`<br><small class="${late?'over':''}">الزيارة الجاية: ${fdate(v.next)}</small>`:''}${v.time?`<br><small>🕒 ${v.time}</small>`:''}${v.lat?`<br><small>📍 <a href="${mapUrl(v.lat,v.lng)}" target=_blank rel=noopener>افتح الموقع على الخريطة</a>${v.acc?' (دقة '+v.acc+' م)':''}${a.lat?(()=>{const m=distM(a.lat,a.lng,v.lat,v.lng);return ' - '+(m<=(S.cfg.nearm||300)?'✅ في موقع العميل ('+fmtM(m)+')':'⚠️ بعيد عن العميل '+fmtM(m))})():''}</small>`:'<br><small class=hint>من غير موقع</small>'}</span>
  <span class=vbtns><button class="add sm" onclick="visitWa(${v.id})">واتساب</button><button class="add sm" onclick="visitNext(${v.id})">ميعاد</button>${v.lat?`<button class="add sm" onclick="visitSetAcc(${v.id})">${a.lat?'حدّث موقع العميل':'احفظ كموقع العميل'}</button>`:''}<button class=x onclick="visitDel(${v.id})">×</button></span></div>`}).join('')||'<p class=hint>لسه مفيش زيارات</p>'}`};
/* ---- visit location (GPS) ---- */
const gpsGet=()=>new Promise((ok,no)=>{if(!navigator.geolocation)return no(new Error('الجهاز لا يدعم الموقع'));navigator.geolocation.getCurrentPosition(p=>ok({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)}),e=>no(e),{enableHighAccuracy:true,timeout:15000,maximumAge:0})});
const gpsErr=e=>e&&e.code===1?'الموقع مرفوض: اسمح للموقع من إعدادات المتصفح':e&&e.code===3?'انتهى الوقت ومقدرش يحدد الموقع، جرب في مكان مفتوح':'تعذر تحديد الموقع';
const distM=(a,b,c,d)=>{const R=6371000,r=x=>x*Math.PI/180,h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(h)))};
const fmtM=m=>m>=1000?(m/1000).toFixed(1)+' كم':m+' م';
const mapUrl=(la,ln)=>'https://www.google.com/maps?q='+la+','+ln;
window.visitLoc=async()=>{const f=document.querySelector('form[onsubmit="visitAdd(event)"]'),st=document.getElementById('locst');if(!f)return;st.textContent='جاري تحديد الموقع...';
 try{const g=await gpsGet();f.lat.value=g.lat;f.lng.value=g.lng;f.acc.value=g.acc;f.gtime.value=new Date().toTimeString().slice(0,5);st.innerHTML='✅ تم تسجيل الموقع (دقة '+g.acc+' م)'}catch(e){st.textContent='⚠️ '+gpsErr(e)}};
window.visitAdd=async e=>{e.preventDefault();const form=e.target;
 if(!form.lat.value){const st=document.getElementById('locst');if(st)st.textContent='جاري تحديد الموقع...';try{const g=await gpsGet();form.lat.value=g.lat;form.lng.value=g.lng;form.acc.value=g.acc;form.gtime.value=new Date().toTimeString().slice(0,5)}catch(x){if(!confirm(gpsErr(x)+'\nتسجل الزيارة من غير موقع؟'))return}}
 const f=Object.fromEntries(new FormData(form)),s=store();
 const v={id:nid(s,'visits'),account_id:Number(f.account_id),rep_id:Number(f.rep_id),date:f.date||nowDay(),purpose:f.purpose,note:f.note||'',next:f.next||'',done:0,at:new Date().toISOString()};
 if(f.lat){v.lat=+f.lat;v.lng=+f.lng;v.acc=+f.acc||0;v.time=f.gtime||''}
 s.visits.push(v);save(s);render()};
window.visitSetAcc=id=>{const s=store(),v=s.visits.find(x=>x.id==id);if(!v||!v.lat)return;const a=s.accounts.find(x=>x.id==v.account_id);if(!a)return;
 if(a.lat&&!confirm('العميل له موقع محفوظ. تستبدله بموقع الزيارة دي؟'))return;a.lat=v.lat;a.lng=v.lng;save(s);render()};
window.visitMapWa=id=>{const s=store(),v=s.visits.find(x=>x.id==id);if(!v||!v.lat)return;window.open('https://wa.me/?text='+encodeURIComponent('موقع الزيارة: '+mapUrl(v.lat,v.lng)),'_blank')};
window.visitDel=id=>{if(!confirm('حذف الزيارة؟'))return;const s=store();s.visits=s.visits.filter(v=>v.id!=id);save(s);render()};
window.visitNext=id=>{const s=store(),v=s.visits.find(x=>x.id==id);if(!v)return;const d=prompt('ميعاد الزيارة الجاية (سنة-شهر-يوم)',v.next||nowDay());if(!d)return;
 v.next=d;v.done=0;save(s);render()};
window.visitWa=id=>{const s=store(),v=s.visits.find(x=>x.id==id);if(!v)return;const a=s.accounts.find(x=>x.id==v.account_id)||{},c=s.cfg||{};
 const t=`مساء الخير${a.contact?' '+a.contact:''}،\nمعك ${c.dist||''} من ${c.company_ar||''}.\n${v.note?'بخصوص: '+v.note+'\n':''}تحب نحدد ميعاد زيارة${v.next?' يوم '+fdate(v.next):''}؟`;
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};

/* ---------- alerts for visits ---------- */
const _alerts=alerts;
alerts=function(){const A=_alerts(),S=store(),T0=nowDay();
 for(const v of S.visits||[]){if(v.done||!v.next)continue;const a=S.accounts.find(x=>x.id==v.account_id)||{},d=daysBetween(T0,v.next);
  if(d<0)A.push({lvl:'red',ic:'🗓️',txt:`زيارة فاتت: ${a.name||''} (متأخرة ${dstr(-d)})`,tab:'visits',key:'v'+v.id});
  else if(d===0)A.push({lvl:'amber',ic:'🗓️',txt:`زيارة مستحقة النهاردة: ${a.name||''}`,tab:'visits',key:'v'+v.id});
  else if(d<=2)A.push({lvl:'amber',ic:'🗓️',txt:`زيارة بعد ${dstr(d)}: ${a.name||''}`,tab:'visits',key:'v'+v.id})}
 A.sort((a,b)=>(a.lvl==='red'?0:1)-(b.lvl==='red'?0:1));return A};

/* ---------- customer discount + special prices ---------- */
function priceSec(accId){const S=store(),a=S.accounts.find(x=>x.id==accId);if(!a)return '';
 const rows=S.products.map(p=>{const sp=specPrice(S,accId,p.id);
  return `<tr><td>${esc(p.name)}</td><td>${n(p.price)}</td><td><input type=number step=0.01 min=0 placeholder="سعر المنتج" value="${sp==null?'':sp}" onchange="setAccPrice(${accId},${p.id},this.value)"></td></tr>`}).join('');
 return `<div class=noprint><h3>خصم وأسعار خاصة للعميل</h3>
 <div class=panel><label class=fl>خصم افتراضي للعميل %<input type=number min=0 max=100 step=0.01 value="${accDisc(a)}" onchange="setAccDisc(${accId},this.value)"></label>
 <p class=hint>الخصم ده بيتحط لوحده في الفاتورة أول ما تختار العميل. ولو حطيت سعر خاص لمنتج، السعر ده هو اللي يتحط في الفاتورة بدل سعر المنتج.</p></div>
 <table><tr><th>المنتج</th><th>السعر الأساسي</th><th>سعر خاص للعميل</th></tr>${rows}</table></div>`}
window.setAccDisc=(accId,v)=>{const s=store(),a=s.accounts.find(x=>x.id==accId);if(!a)return;a.discount=Math.max(0,Math.min(100,Number(v)||0));save(s);render()};
window.setAccPrice=(accId,prodId,v)=>{const s=store();s.accprices=s.accprices||[];
 const i=s.accprices.findIndex(p=>p.account_id==accId&&p.product_id==prodId);
 if(v===''||v==null){if(i>=0)s.accprices.splice(i,1)}else{const pr=+v;if(i>=0)s.accprices[i].price=pr;else s.accprices.push({id:nid(s,'accprices'),account_id:accId,product_id:prodId,price:pr})}
 save(s)};
const _stmt=V.statement;V.statement=function(){return _stmt()+priceSec(stmtAcc)};

/* ---------- invoice: default discount + special price ---------- */
const _setDraft=window.setDraft;
window.setDraft=function(k,v){_setDraft(k,v);if(k==='account_id'&&draft){const S=store(),a=S.accounts.find(x=>x.id==v);
 if(a){draft.discount=accDisc(a);render()}}};
const _pick=window.pickPrice;
window.pickPrice=function(id){_pick(id);if(!draft)return;const S=store(),sp=specPrice(S,draft.account_id,id);
 if(sp!=null){draft.pend.price=sp;const el=$('#iprice');if(el)el.value=sp}};
const _inv=V.inv;
V.inv=function(id){const h=_inv(id);return h.replace('<div class=noprint>','<div class=noprint><button class=add onclick="shareInv('+id+')">📤 واتساب</button> ')};
window.shareInv=id=>{const S=store(),v=S.invoices.find(x=>x.id==id);if(!v)return;const a=S.accounts.find(x=>x.id==v.account_id)||{},c=S.cfg||{};
 let t=`فاتورة رقم ${v.number}\n${c.company_ar||''}\nالعميل: ${a.name||''}\nالتاريخ: ${fdate(v.date)}\n`;
 v.items.forEach((it,i)=>{const p=S.products.find(p=>p.id==it.product_id)||{};t+=`${i+1}) ${p.name||''} × ${n(it.qty)} = ${n(it.total)}\n`});
 t+=`الإجمالي قبل الخصم: ${n(v.subtotal)}\nالخصم: ${n(v.discount)}%\nالإجمالي المطلوب: ${n(v.total)} جنيه`;
 shareText(t)};
const _stShare=V.statement;
V.statement=function(){return _stShare().replace('<div class=noprint><select','<div class="noprint sfbar sbar"><select').replace('<button class=add onclick="window.print()">طباعة الكشف</button>','<button class=add onclick="window.print()">طباعة الكشف</button> <button class=add onclick="shareStmt()">📤 واتساب</button>')};
window.shareStmt=()=>{const S=store(),a=S.accounts.find(x=>x.id==stmtAcc);if(!a)return;const L=ledger(S,a.id),c=S.cfg||{};
 const t=`كشف حساب - ${c.company_ar||''}\nالعميل: ${a.name||''}\nإجمالي الفواتير: ${n(L.owed)}\nالمدفوع: ${n(L.paid)}\nالمرتجعات: ${n(L.ret)}\nالمتبقي: ${n(L.balance)} جنيه`;
 shareText(t)};

const _invs=V.invoices;
V.invoices=function(){if(!draft){const S=store(),a=S.accounts[0];
 draft={account_id:a?a.id:'',rep_id:D.reps[0]?D.reps[0].id:'',dist:(S.cfg.dist||''),date:today,discount:a?accDisc(a):0,items:[],reg:true,pend:{}}}
 return _invs()};

/* ---------- charts ---------- */
function hbars(items){const mx=Math.max(1,...items.map(i=>i.v));return items.map(i=>`<div class=hb><span class=hl>${esc(i.l)}</span><span class=hbw><i style="width:${Math.max(2,Math.round(100*i.v/mx))}%"></i></span><b>${n(Math.round(i.v))}</b></div>`).join('')}
function colsHtml(items){const mx=Math.max(1,...items.map(i=>i.v));return `<div class=cols>${items.map(i=>`<div class=col1><div class=cbar><i style="height:${Math.max(2,Math.round(100*i.v/mx))}%"></i></div><span>${i.l}</span><b>${i.v?n(Math.round(i.v)):''}</b></div>`).join('')}</div>`}
const MON=['ينا','فبر','مار','أبر','ماي','يون','يول','أغس','سبت','أكت','نوف','ديس'];
function chartsHtml(){const S=store(),d=new Date(),ms=[];
 for(let i=5;i>=0;i--){const t=new Date(d.getFullYear(),d.getMonth()-i,1),k=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0');
  ms.push({l:MON[t.getMonth()],v:r3Lines(S,k).reduce((a,x)=>a+x.val,0)})}
 const all={};for(const v of S.invoices){const k=String(v.date).slice(0,7);for(const it of v.items){const x=all[it.product_id]=all[it.product_id]||{u:0,v:0};x.u+=it.qty;x.v+=it.total}}
 const byP=Object.entries(all).map(([id,x])=>({l:(S.products.find(p=>p.id==id)||{}).name||'-',v:x.v})).sort((a,b)=>b.v-a.v).slice(0,5);
 const byA=S.accounts.map(a=>({l:a.name,v:S.invoices.filter(v=>v.account_id==a.id).reduce((x,v)=>x+v.total,0)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,5);
 const bal=S.accounts.reduce((x,a)=>x+ledger(S,a.id).balance,0);
 return `<div class=chart><b>مبيعات آخر ٦ شهور</b>${colsHtml(ms)}</div>
 <div class=chart><b>أكبر ٥ عملاء (بإجمالي الفواتير)</b>${byA.length?hbars(byA):'<p class=hint>لسه مفيش فواتير</p>'}</div>
 <div class=chart><b>أكبر ٥ منتجات مبيعًا</b>${byP.length?hbars(byP):'<p class=hint>لسه مفيش فواتير</p>'}</div>
 <div class=panel>إجمالي المتبقي على العملاء: <b class="${bal>0?'over':''}">${n(bal)} جنيه</b></div>`}
const _dash3=V.dash;
V.dash=async function(){const h=await _dash3();const i=h.indexOf('<p>الشهر');const c=chartsHtml();
 return i>0?h.slice(0,i)+c+h.slice(i):h+c};

/* ---------- search + export bar ---------- */
const SEARCHABLE={accounts:1,products:1,invoices:1,sales:1,payments:1,purchases:1,returns:1,statement:1,visits:1,followups:1,reps:1,targets:1,stock:1};
const SQ={};
window.SQ=SQ;
function applySearch(){const app=$('#app');if(!app)return;const q=(SQ[cur]||'').trim().toLowerCase();
 let shown=0;app.querySelectorAll('table tr,.invrow').forEach(r=>{if(r.querySelector('th')){r.style.display='';return}
  const hit=!q||(r.textContent||'').toLowerCase().indexOf(q)>=0;r.style.display=hit?'':'none';if(hit)shown++});
 const c=document.getElementById('sfc');if(c)c.textContent=q?(shown+' نتيجة'):''}
window.applySearch=applySearch;
window.exportVisible=()=>{const app=$('#app'),rows=[...app.querySelectorAll('table tr')].filter(r=>r.style.display!=='none');
 if(!rows.length){if(['visits','payments','purchases','returns','accounts','products','invoices','sales'].indexOf(cur)>=0){expAll(cur);return}alert('مفيش جدول في الصفحة دي');return}
 dlCsv((tabs[cur]||cur)+'-'+nowDay(),rows.map(r=>{const cs=[...r.children];const v=cs.map(td=>{const i=td.querySelector('input');return i?i.value:td.textContent.trim()});
  if(cs.length&&cs[cs.length-1].querySelector('button'))v.pop();return v}))};
function enhance(){const app=$('#app');if(!app||!SEARCHABLE[cur]||document.getElementById('sfsearch'))return;
 const d=document.createElement('div');d.className='sfbar';
 d.innerHTML='<input id=sfsearch placeholder="🔍 بحث في القائمة..." value="'+esc(SQ[cur]||'')+'" oninput="SQ[\''+cur+'\']=this.value;applySearch()"><button class="add sm" onclick="exportVisible()">⬇ تصدير CSV</button><span id=sfc class=hint></span>';
 app.insertBefore(d,app.firstChild);applySearch()}
const _render3=window.render;
window.render=async function(){await _render3();enhance()};

/* ---------- full export panel ---------- */
function expPanel(){return `<h3>تصدير للكمبيوتر (Excel / CSV)</h3><div class="panel noprint"><p class=hint>الملف بينزل على الموبايل ويفتح في Excel بسهولة، وبيدعم العربي.</p>
 <button class="add sm" onclick="expAll('accounts')">العملاء والأرصدة</button> <button class="add sm" onclick="expAll('products')">المنتجات والمخزون</button> <button class="add sm" onclick="expAll('invoices')">الفواتير</button> <button class="add sm" onclick="expAll('sales')">المبيعات</button> <button class="add sm" onclick="expAll('payments')">التحصيل</button> <button class="add sm" onclick="expAll('visits')">الزيارات</button> <button class="add sm" onclick="expAll('purchases')">المشتريات</button> <button class="add sm" onclick="expAll('returns')">المرتجعات</button></div>`}
window.expAll=k=>{const S=store(),T0=nowDay();let rows=[];
 if(k==='accounts')rows=[['الاسم','النوع','المنطقة','المسؤول','تليفون','الخصم %','إجمالي الفواتير','المدفوع','المتبقي'],...S.accounts.map(a=>{const L=ledger(S,a.id);return[a.name,TY[a.type]||a.type,a.city||'',a.contact||'',a.phone||'',accDisc(a),L.owed,L.paid,L.balance]})];
 else if(k==='products')rows=[['المنتج','سعر الجمهور','الخصم %','بعد الخصم','المخزون','الصلاحية','التشغيلة'],...S.products.map(p=>[p.name,p.price,p.discount||0,r2(p.price*(1-(p.discount||0)/100)),p.stock||0,p.expiry||'',p.batch||''])];
 else if(k==='invoices')rows=[['رقم الفاتورة','التاريخ','العميل','الصنف','العدد','السعر','الإجمالي','إجمالي الفاتورة','الخصم %'],...S.invoices.flatMap(v=>(v.items||[]).map(it=>{const p=S.products.find(p=>p.id==it.product_id)||{};return[v.number,v.date,nm('accounts',v.account_id),p.name||'',it.qty,it.price,it.total,v.total,v.discount]}))];
 else if(k==='sales')rows=[['التاريخ','المندوب','المنتج','العميل','الوحدات'],...S.sales.map(s=>[s.date,nm('reps',s.rep_id),nm('products',s.product_id),nm('accounts',s.account_id),s.units])];
 else if(k==='payments')rows=[['التاريخ','العميل','المبلغ','ملاحظة'],...S.payments.map(p=>[p.date,nm('accounts',p.account_id),p.amount,p.note||''])];
 else if(k==='visits')rows=[['التاريخ','العميل','المندوب','النوع','ملاحظات','الزيارة الجاية','الوقت','الموقع'],...S.visits.map(v=>[v.date,nm('accounts',v.account_id),nm('reps',v.rep_id),PURP[v.purpose]||v.purpose||'',v.note||'',v.next||'',v.time||'',v.lat?mapUrl(v.lat,v.lng):''])];
 else if(k==='purchases')rows=[['رقم','التاريخ','المورد','الصنف','الكمية','الصلاحية','التشغيلة'],...S.purchases.flatMap(v=>(v.items||[]).map(it=>[v.number,v.date,v.supplier||'',nm('products',it.product_id),it.qty,it.expiry||'',it.batch||'']))];
 else if(k==='returns')rows=[['التاريخ','النوع','الطرف','المنتج','الكمية','القيمة'],...S.returns.map(r=>[r.date,r.type==='customer'?'من عميل':'لمورد',r.type==='customer'?nm('accounts',r.account_id):(r.supplier||''),nm('products',r.product_id),r.qty,r.amount])];
 dlCsv(k+'-'+T0,rows)};
const _rep3=V.report;V.report=function(){return _rep3()+expPanel()};

setTimeout(()=>{if(document.querySelector('.gate'))return;
 if(document.getElementById('app')&&document.getElementById('app').innerHTML)render();else{enhance();updateBell()}},80);
