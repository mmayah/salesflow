/* SalesFlow round 4: today summary, map + nearest-first route, dormant customers, WhatsApp quote, sectioned settings */
const CF4={dormant_days:30,nearm:300,q_prod:'Povixil',q_qty:1,q_valid:7,q_phone:'',
 q_intro:'السلام عليكم{contact}،\nأنا {dist} من {company}. ده عرض السعر المطلوب:',
 q_footer:'للطلب أو أي استفسار كلمني في أي وقت.',
 wa_dormant:'السلام عليكم{contact}، واحشنا في {account}. محتاجين أي أصناف من {company}؟ تحب أعدي عليك؟'};
const cfg4=()=>{const c=store().cfg||{},o={};for(const k in CF4)o[k]=c[k]==null||c[k]===''?CF4[k]:c[k];if(c.q_phone!=null)o.q_phone=c.q_phone;if(c.q_footer!=null)o.q_footer=c.q_footer;return o};
const tpl4=(t,a)=>{const S=store(),c=S.cfg||{};const v={contact:a&&a.contact?' '+a.contact:'',account:a?a.name:'',dist:c.dist||'',company:c.company_ar||''};return String(t).replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m)};
const hasLoc=a=>a&&a.lat&&a.lng;
const lastBuy=(S,id)=>{let d='';for(const v of S.invoices)if(v.account_id==id&&String(v.date)>d)d=String(v.date);for(const x of S.sales)if(x.account_id==id&&String(x.date)>d)d=String(x.date);return d};
const waTo=(a,t)=>{const p=waPhone(a&&a.phone);window.open('https://wa.me/'+p+'?text='+encodeURIComponent(t),'_blank')};
const TABS4={dash:'لوحة التحكم',today:'ملخص اليوم',alerts:'الإشعارات',visits:'الزيارات',map:'الخريطة والمسار',dormant:'العملاء الواقفين',quote:'عرض سعر',accounts:'العملاء',invoices:'الفواتير',purchases:'المشتريات',returns:'المرتجعات',payments:'التحصيل',statement:'كشف حساب',stock:'المخزون',products:'المنتجات',sales:'المبيعات',report:'التقرير الشهري',targets:'التارجت',pipeline:'الصفقات',followups:'المتابعات',reps:'المناديب',settings:'الإعدادات'};
for(const k in tabs)delete tabs[k];Object.assign(tabs,TABS4);
SEARCHABLE.dormant=1;
window.accHere=async id=>{try{const g=await gpsGet();const s=store(),a=s.accounts.find(x=>x.id==id);if(!a)return;a.lat=g.lat;a.lng=g.lng;save(s);render()}catch(e){alert(gpsErr(e))}};
window.goQuote=id=>{Q.acc=id;go('quote')};
window.goAcc=id=>{go('accounts')};

/* ---------- today ---------- */
V.today=function(){const S=store(),T0=nowDay();
 const vt=S.visits.filter(v=>v.date===T0),vl=vt.filter(v=>v.lat);
 const due=S.visits.filter(v=>!v.done&&v.next&&v.next<=T0);
 const inv=S.invoices.filter(v=>v.date===T0),tot=inv.reduce((a,v)=>a+v.total,0);
 const pay=(S.payments||[]).filter(p=>p.date===T0).reduce((a,p)=>a+p.amount,0);
 const noloc=S.accounts.filter(a=>!hasLoc(a));
 const row=v=>{const a=S.accounts.find(x=>x.id==v.account_id)||{};return `<div class=al>${v.lat?'📍':'▫️'} ${esc(a.name||'')} <small>${PURP[v.purpose]||''}${v.time?' - '+v.time:''}</small></div>`};
 return `<h3>ملخص النهاردة (${fdate(T0)})</h3>
 <div class=cards><div class=card><span>زيارات النهاردة</span><b>${vt.length}</b></div><div class=card><span>بموقع مسجل</span><b>${vl.length}</b></div><div class=card><span>فواتير النهاردة</span><b>${inv.length}</b></div><div class=card><span>إجمالي الفواتير</span><b>${n(tot)}</b></div><div class=card><span>تحصيل النهاردة</span><b>${n(pay)}</b></div><div class=card><span>زيارات مستحقة/فايتة</span><b class="${due.length?'over':''}">${due.length}</b></div></div>
 <div class=panel><button class=add onclick="shareToday()">📤 ابعت الملخص واتساب</button></div>
 <h3>زيارات النهاردة</h3><div class=panel>${vt.map(row).join('')||'<p class=hint>لسه مفيش زيارات النهاردة</p>'}</div>
 <h3>زيارات مستحقة أو فايتة</h3><div class=panel>${due.map(v=>{const a=S.accounts.find(x=>x.id==v.account_id)||{};return `<div class="al red">🗓️ ${esc(a.name||'')} <small>${fdate(v.next)}</small></div>`}).join('')||'<p class=hint>مفيش</p>'}</div>
 <h3>عملاء ملهمش موقع محفوظ (${noloc.length})</h3><p class=hint>روح للعميل واضغط الزر وهو قدامك، والموقع بيتحفظ.</p>
 ${noloc.map(a=>`<div class=invrow><span class=m><b>${esc(a.name)}</b> <small>${esc(a.city||'')}</small></span><button class="add sm" onclick="accHere(${a.id})">📍 أنا عند العميل</button></div>`).join('')||'<p class=hint>كل العملاء ليهم موقع ✅</p>'}`};
window.shareToday=()=>{const S=store(),T0=nowDay(),c=S.cfg||{};const vt=S.visits.filter(v=>v.date===T0);
 const inv=S.invoices.filter(v=>v.date===T0);
 let t=`ملخص ${fdate(T0)} - ${c.company_ar||''}\nالزيارات: ${vt.length} (بموقع: ${vt.filter(v=>v.lat).length})\n`;
 vt.forEach(v=>{const a=S.accounts.find(x=>x.id==v.account_id)||{};t+=`- ${a.name||''}${v.note?': '+v.note:''}\n`});
 t+=`الفواتير: ${inv.length} بإجمالي ${n(inv.reduce((a,v)=>a+v.total,0))} جنيه\nالتحصيل: ${n((S.payments||[]).filter(p=>p.date===T0).reduce((a,p)=>a+p.amount,0))} جنيه`;shareText(t)};

/* ---------- map + route ---------- */
const M4={scope:'all',city:'',from:null,map:null};
function m4List(S){const T0=nowDay();let L=S.accounts.filter(hasLoc);
 if(M4.city)L=L.filter(a=>a.city===M4.city);
 if(M4.scope==='due'){const ids=new Set(S.visits.filter(v=>!v.done&&v.next&&v.next<=T0).map(v=>v.account_id));L=L.filter(a=>ids.has(a.id))}
 else if(M4.scope==='dormant'){const dd=+cfg4().dormant_days;L=L.filter(a=>{const lb=lastBuy(S,a.id);return !lb||daysBetween(lb,T0)>=dd})}
 return L}
function m4Route(L){const left=L.slice(),out=[];let cur=M4.from?{lat:M4.from.lat,lng:M4.from.lng}:null;
 if(!cur&&left.length){cur=left.shift();out.push({a:cur,d:0})}
 while(left.length){let bi=0,bd=1e12;left.forEach((a,i)=>{const d=distM(cur.lat,cur.lng,a.lat,a.lng);if(d<bd){bd=d;bi=i}});const a=left.splice(bi,1)[0];out.push({a,d:bd});cur=a}
 return out}
V.map=function(){const S=store(),R=m4Route(m4List(S));
 const cities=[...new Set(S.accounts.map(a=>a.city).filter(Boolean))];
 const total=R.reduce((x,r)=>x+r.d,0),noloc=S.accounts.filter(a=>!hasLoc(a)).length;
 const wp=R.slice(0,-1).slice(0,9).map(r=>r.a.lat+','+r.a.lng).join('|'),last=R[R.length-1];
 const gurl=last?'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+last.a.lat+','+last.a.lng+(wp?'&waypoints='+encodeURIComponent(wp):''):'';
 setTimeout(()=>m4Init(R),60);
 return `<h3>خريطة العملاء ومسار الزيارات</h3>
 <div class="panel noprint"><label class=fl>عرض<select onchange="M4.scope=this.value;render()"><option value=all ${M4.scope==='all'?'selected':''}>كل العملاء اللي ليهم موقع</option><option value=due ${M4.scope==='due'?'selected':''}>زيارات مستحقة/فايتة</option><option value=dormant ${M4.scope==='dormant'?'selected':''}>العملاء الواقفين</option></select></label>
 <label class=fl>المنطقة<select onchange="M4.city=this.value;render()"><option value="">الكل</option>${cities.map(c=>`<option ${M4.city===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
 <button class=add onclick="m4From()">📍 رتب من موقعي الحالي</button> ${M4.from?'<button class="add grey" onclick="M4.from=null;render()">إلغاء نقطة البداية</button>':''}
 <p class=hint>${noloc?noloc+' عميل ملهمش موقع (شوفهم في "ملخص اليوم"). ':''}المسار بيبدأ من أقرب عميل لنقطة البداية وبعدها الأقرب فالأقرب.</p></div>
 <div id=map class=mapbox><p class=hint>جاري تحميل الخريطة...</p></div>
 ${R.length?`<div class=panel>عدد المحطات: <b>${R.length}</b> - مسافة تقريبية في خط مستقيم: <b>${fmtM(total)}</b>${gurl?`<br><a class="add sm lnk" href="${gurl}" target=_blank rel=noopener>🧭 افتح المسار في خرائط جوجل</a>${R.length>10?' <small class=hint>(أول 10 محطات)</small>':''}`:''}</div>`:'<p class=hint>مفيش عملاء بموقع في الاختيار ده. سجل موقع العملاء من الزيارات أو من "ملخص اليوم".</p>'}
 ${R.map((r,i)=>`<div class=invrow><span class=no>${i+1}</span><span class=m><b>${esc(r.a.name)}</b> <small>${esc(r.a.city||'')}</small><br><small>${i||M4.from?'بعد '+fmtM(r.d)+' عن المحطة السابقة':'نقطة البداية'}</small></span><span class=vbtns><a class="add sm lnk" href="${mapUrl(r.a.lat,r.a.lng)}" target=_blank rel=noopener>خريطة</a><button class="add sm" onclick="goQuote(${r.a.id})">عرض سعر</button></span></div>`).join('')}`};
window.M4=M4;
window.m4From=async()=>{try{M4.from=await gpsGet();render()}catch(e){alert(gpsErr(e))}};
function m4Load(){return new Promise((ok,no)=>{if(window.L)return ok();if(!document.getElementById('lfcss')){const l=document.createElement('link');l.id='lfcss';l.rel='stylesheet';l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(l)}
 const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
async function m4Init(R){const el=document.getElementById('map');if(!el)return;
 try{await m4Load()}catch(e){el.innerHTML='<p class=hint>الخريطة محتاجة إنترنت. المسار تحت شغال عادي.</p>';return}
 if(!document.getElementById('map')||!window.L)return;if(M4.map){try{M4.map.remove()}catch(e){}}
 const mp=M4.map=L.map(el,{scrollWheelZoom:false}).setView([30.55,31.0],9);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(mp);
 const pts=[];R.forEach((r,i)=>{pts.push([r.a.lat,r.a.lng]);L.marker([r.a.lat,r.a.lng],{icon:L.divIcon({className:'',html:'<div class=pin>'+(i+1)+'</div>',iconSize:[26,26]})}).addTo(mp).bindPopup(esc(r.a.name))});
 if(M4.from){pts.unshift([M4.from.lat,M4.from.lng]);L.circleMarker([M4.from.lat,M4.from.lng],{radius:7,color:'#e63946'}).addTo(mp).bindPopup('موقعك')}
 if(pts.length>1)L.polyline(pts,{color:'#14213d',weight:3,dashArray:'6 6'}).addTo(mp);
 if(pts.length)mp.fitBounds(pts,{padding:[30,30],maxZoom:15});setTimeout(()=>mp.invalidateSize(),200)}

/* ---------- dormant customers ---------- */
V.dormant=function(){const S=store(),T0=nowDay(),dd=+cfg4().dormant_days;
 const rows=S.accounts.map(a=>{const lb=lastBuy(S,a.id);return{a,lb,d:lb?daysBetween(lb,T0):null,bal:ledger(S,a.id).balance}});
 const dorm=rows.filter(r=>r.d!=null&&r.d>=dd).sort((x,y)=>y.d-x.d),never=rows.filter(r=>r.d==null);
 const card=r=>{const a=r.a;return `<div class="invrow vcard"><span class=no>${r.d==null?'-':r.d}</span><span class=m><b>${esc(a.name)}</b> <small>${TY[a.type]||a.type||''} ${esc(a.city||'')}</small><br><small>${r.lb?'آخر شراء: '+fdate(r.lb)+' (من '+dstr(r.d)+')':'لسه ما اشترى'}${r.bal>0?' - عليه '+n(r.bal)+' جنيه':''}</small></span>
  <span class=vbtns><button class="add sm" onclick="dormWa(${a.id})">واتساب</button>${a.phone?`<a class="add sm lnk" href="tel:${esc(a.phone)}">اتصال</a>`:''}<button class="add sm" onclick="goQuote(${a.id})">عرض سعر</button></span></div>`};
 return `<h3>العملاء الواقفين (${dorm.length})</h3><p class=hint>عملاء مشتروش من ${dstr(dd)} أو أكتر. غيّر المدة من الإعدادات. الرقم على اليمين = عدد الأيام.</p>
 ${dorm.map(card).join('')||'<p class=hint>مفيش عملاء واقفين ✅</p>'}
 <h3>عملاء لسه ما اشتروش (${never.length})</h3>${never.map(card).join('')||'<p class=hint>مفيش</p>'}`};
window.dormWa=id=>{const s=store(),a=s.accounts.find(x=>x.id==id);if(a)waTo(a,tpl4(cfg4().wa_dormant,a))};

/* ---------- WhatsApp price quote ---------- */
const Q={acc:null,lines:null,disc:null};
function qInit(S){if(!Q.acc||!S.accounts.find(a=>a.id==Q.acc))Q.acc=S.accounts[0]?S.accounts[0].id:null;
 if(!Q.lines){Q.lines={};const c=cfg4(),p=S.products.find(p=>p.name.toLowerCase().indexOf(String(c.q_prod).toLowerCase())>=0);if(p)Q.lines[p.id]=+c.q_qty||1}}
function qCalc(S){const a=S.accounts.find(x=>x.id==Q.acc)||{},disc=Q.disc!=null?Q.disc:accDisc(a),L=[];
 for(const p of S.products){const q=+Q.lines[p.id]||0;if(q<=0)continue;const sp=specPrice(S,a.id,p.id),pr=sp!=null?sp:p.price;L.push({p,q,pr,t:r2(pr*q)})}
 const sub=r2(L.reduce((x,l)=>x+l.t,0));return{a,disc,L,sub,tot:r2(sub*(1-disc/100))}}
function qText(S){const c=cfg4(),X=qCalc(S);if(!X.L.length)return '';
 const till=new Date(Date.now()+(+c.q_valid||0)*864e5).toISOString().slice(0,10);
 let t=tpl4(c.q_intro,X.a)+'\n\n';
 X.L.forEach((l,i)=>{t+=`${i+1}) ${l.p.name} × ${n(l.q)} × ${n(l.pr)} = ${n(l.t)}\n`});
 t+=`\nالإجمالي: ${n(X.sub)} جنيه\n`;if(X.disc>0)t+=`الخصم: ${n(X.disc)}%\nالمطلوب بعد الخصم: ${n(X.tot)} جنيه\n`;
 if(+c.q_valid>0)t+=`العرض ساري لحد ${fdate(till)}\n`;
 if(c.q_footer)t+='\n'+tpl4(c.q_footer,X.a);if(c.q_phone)t+='\n'+c.q_phone;return t}
V.quote=function(){const S=store();qInit(S);const X=qCalc(S),t=qText(S);
 return `<h3>عرض سعر واتساب</h3><p class=hint>اختار العميل والأصناف والكمية، والرسالة بتتجهز لوحدها. الخصم والأسعار الخاصة بتتاخد من بيانات العميل. نص الرسالة تعدله من الإعدادات.</p>
 <div class=panel><label class=fl>العميل<select onchange="Q.acc=+this.value;Q.disc=null;render()">${accOpts(Q.acc)}</select></label>
 <label class=fl>الخصم %<input type=number min=0 max=100 step=0.01 value="${X.disc}" onchange="Q.disc=Math.max(0,Math.min(100,Number(this.value)||0));render()"></label></div>
 <div class=qt><table><tr><th>الصنف</th><th>السعر</th><th>الكمية</th></tr>${S.products.map(p=>{const sp=specPrice(S,Q.acc,p.id);return `<tr><td>${esc(p.name)}</td><td>${n(sp!=null?sp:p.price)}${sp!=null?' ★':''}</td><td><input type=number min=0 step=1 value="${Q.lines[p.id]||''}" placeholder=0 onchange="Q.lines[${p.id}]=Number(this.value)||0;render()"></td></tr>`}).join('')}</table></div>
 ${t?`<h3>الرسالة</h3><pre class=qpre>${esc(t)}</pre><button class=add onclick="quoteSend()">📤 ابعت واتساب للعميل</button> <button class="add grey" onclick="quoteCopy()">نسخ</button>`:'<p class=hint>اختار صنف وكمية</p>'}`};
window.quoteSend=()=>{const S=store();qInit(S);const t=qText(S),a=S.accounts.find(x=>x.id==Q.acc)||{};if(!t)return;if(a.phone)waTo(a,t);else{if(!confirm('العميل ملوش رقم تليفون. تختار الشخص من واتساب؟'))return;shareText(t)}};
window.quoteCopy=()=>{const t=qText(store());if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>alert('تم النسخ'),()=>prompt('انسخ الرسالة',t));else prompt('انسخ الرسالة',t)};

/* ---------- settings: sections + new variables ---------- */
window.saveCfg4=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 for(const k in f){s.cfg[k]=['dormant_days','nearm','q_qty','q_valid'].includes(k)?(f[k]===''?CF4[k]:Math.max(0,Number(f[k])||0)):f[k]}
 save(s);alert('تم الحفظ');render()};
function sec4(){const c=cfg4(),S=store(),fl=(k,l,t='number',st='min=0')=>`<label class=fl>${l}<input name=${k} type=${t} ${st} value="${esc(c[k])}"></label>`,ta=(k,l)=>`<label class=fl>${l}<textarea name=${k} rows=4>${esc(c[k])}</textarea></label>`;
 const hint='<p class=hint>اكتب {contact} مكان اسم المسؤول، {account} اسم العميل، {dist} اسمك، {company} اسم الشركة.</p>';
 return `<h3>العملاء الواقفين والموقع</h3><form onsubmit="saveCfg4(event)">${fl('dormant_days','العميل يعتبر واقف بعد (يوم من آخر شراء)')}${fl('nearm','المسافة اللي تعتبر "في موقع العميل" (متر)')}<button class=add>حفظ</button></form>
 <h3>عرض السعر</h3><form onsubmit="saveCfg4(event)"><label class=fl>الصنف الافتراضي (جزء من الاسم)<input name=q_prod value="${esc(c.q_prod)}"></label>${fl('q_qty','الكمية الافتراضية')}${fl('q_valid','مدة سريان العرض (يوم، 0 = من غير)')}<label class=fl>رقم تليفونك يظهر في آخر الرسالة<input name=q_phone type=tel value="${esc(c.q_phone)}"></label>${ta('q_intro','مقدمة الرسالة')}${ta('q_footer','خاتمة الرسالة')}${hint}<button class=add>حفظ</button></form>
 <h3>رسالة العملاء الواقفين</h3><form onsubmit="saveCfg4(event)">${ta('wa_dormant','نص رسالة الواتساب')}${hint}<button class=add>حفظ</button></form>`}
const _set4=V.settings;
V.settings=function(){const h=_set4()+sec4(),parts=h.split('<h3>');let out=parts[0];
 parts.slice(1).forEach((p,i)=>{const j=p.indexOf('</h3>');out+=`<details class=sec><summary>${p.slice(0,j)}</summary>${p.slice(j+5)}</details>`});return out};
