/* فارما كيور — فواتير + عملاء + تحصيلات شهرية + تنظيم الشغل */
const KEY='cure.v1';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>{x=Math.round((+x||0)*100)/100;return x.toLocaleString('en-US',{maximumFractionDigits:2})};
const r2=x=>Math.round((+x||0)*100)/100;
const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const fexp=e=>{e=String(e||'');return /^\d{4}-\d{2}$/.test(e)?e.slice(5)+'/'+e.slice(0,4):e};
const normM=v=>{v=String(v==null?'':v).trim();if(!v)return '';let m=v.match(/^(\d{4})[-\/](\d{1,2})$/);if(m)return m[1]+'-'+String(m[2]).padStart(2,'0');m=v.match(/^(\d{1,2})[-\/](\d{4})$/);if(m)return m[2]+'-'+String(m[1]).padStart(2,'0');m=v.match(/^(\d{2})(\d{4})$/);if(m)return m[2]+'-'+m[1];m=v.match(/^(\d{1,2})[-\/](\d{2})$/);if(m)return '20'+m[2]+'-'+String(m[1]).padStart(2,'0');return v};
const dspM=e=>/^\d{4}-\d{2}$/.test(String(e==null?'':e))?String(e).slice(5)+'/'+String(e).slice(0,4):(e||'');
const mkey=d=>String(d).slice(0,7);
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const mname=k=>MONTHS[+k.slice(5,7)-1]+' '+k.slice(0,4);
const waPhone=p=>{p=String(p||'').replace(/\D/g,'');if(p.startsWith('0'))p='2'+p;return p};
const TYPES=['مخزن أدوية','صيدلية','مستشفى','مركز طبي','دكتور','أخرى'];

/* ===== تفقيط ===== */
const ONES=['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'];
const TENS=['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
const HUND=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
function w999(n){const p=[];const h=Math.floor(n/100),r=n%100;if(h)p.push(HUND[h]);
 if(r){if(r<20)p.push(ONES[r]);else{const u=r%10,t=Math.floor(r/10);p.push(u?ONES[u]+' و'+TENS[t]:TENS[t])}}
 return p.join(' و')}
function grp(k,one,two,pl,sg){if(k===1)return one;if(k===2)return two;if(k<=10)return w999(k)+' '+pl;return w999(k).replace(/مائتان$/,'مائتا')+' '+one}
function wordsInt(n){if(n===0)return 'صفر';const p=[];
 const m=Math.floor(n/1e6),th=Math.floor((n%1e6)/1000),r=n%1000;
 if(m)p.push(grp(m,'مليون','مليونان','ملايين','مليوناً'));
 if(th)p.push(grp(th,'ألف','ألفان','آلاف','ألفاً'));
 if(r)p.push(w999(r));return p.join(' و')}
function tafqeet(v){v=r2(v);const i=Math.floor(v),f=Math.round((v-i)*100);
 let t=wordsInt(i)+' جنيهاً';if(f)t+=' و'+wordsInt(f)+' قرشاً';return t+' فقط لا غير'}

/* ===== البيانات ===== */
const RAW_PRODUCTS=[
 ['أوكسازوليد أقراص','',0],
 ['أوكسازوليد شراب','',0],
 ['فارما بلس أقراص','',0],
 ['فارما بلس شراب','',0],
 ['أزروفارما','',0]];
const RAW_GOVS=[
 ['المنوفية',['تلا','شبين الكوم','السادات','قويسنا','بركة السبع','منوف','أشمون','الباجور','الشهداء']],
 ['القليوبية',['بنها','قليوب','القناطر الخيرية','الخانكة','كفر شكر','طوخ','شبين القناطر','شبرا الخيمة']],
 ['الشرقية',['الزقازيق','منيا القمح','بلبيس','مشتول السوق','أبو حماد','أبو كبير','أولاد صقر','فاقوس','ههيا','ديرب نجم','كفر صقر','الإبراهيمية','الحسينية','صان الحجر','العاشر من رمضان']]
];
function emptyState(){const s={_id:{},customers:[],invoices:[],payments:[],tasks:[],products:[],govs:RAW_GOVS.map(g=>({name:g[0],centers:g[1].slice()})),
 cfg:{company_ar:'فارما كيور',company_en:'Pharma Cure',cr:'',tax:'',address:'',phone:'',rep:'',invno:1,target:0,base:0,cash:0,bonus:0}};
 RAW_PRODUCTS.forEach(p=>s.products.push({id:nid(s,'products'),name:p[0],pack:p[1],price:p[2],active:true}));return s}
function nid(s,k){s._id[k]=(s._id[k]||0)+1;return s._id[k]}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=emptyState();localStorage.setItem(KEY,JSON.stringify(s))}
 if(!s.returns){try{if(!localStorage.getItem('cure.v1.pre-stock'))localStorage.setItem('cure.v1.pre-stock',localStorage.getItem(KEY))}catch(e){}s.returns=[]}
 for(const t of['customers','invoices','payments','tasks','products'])if(!s[t])s[t]=[];
 if(!s._id)s._id={};if(!Array.isArray(s.areas))s.areas=[];s.customers.forEach(c=>{const a=String(c.area||'').trim();if(a&&!s.areas.includes(a))s.areas.push(a)});
 if(!Array.isArray(s.govs)||!s.govs.length)s.govs=RAW_GOVS.map(g=>({name:g[0],centers:g[1].slice()}));
 RAW_GOVS.forEach(r=>{const g=s.govs.filter(x=>String(x.name).trim()===r[0])[0];if(!g)s.govs.push({name:r[0],centers:r[1].slice()});else{if(!Array.isArray(g.centers))g.centers=[];if(!g.centers.length)g.centers=r[1].slice()}});
 const NZ=t=>String(t||'').trim().replace(/[أإآ]/g,'ا').replace(/[يى]/g,'ي').replace(/[ةه]/g,'ه');s.customers.forEach(c=>{if(c.gov===undefined){const a=String(c.area||'').trim();let g='';if(a){const h=s.govs.filter(x=>x.centers.indexOf(a)>-1)[0];if(h)g=h.name;else{const gg=s.govs.filter(x=>NZ(x.name)===NZ(a))[0];if(gg){g=gg.name;c.area=''}else{const h2=s.govs.filter(x=>x.centers.some(y=>NZ(y)===NZ(a)))[0];if(h2){g=h2.name;c.area=h2.centers.filter(y=>NZ(y)===NZ(a))[0]}}}}c.gov=g}});const D=emptyState().cfg;if(!s.cfg)s.cfg=D;
 for(const k of['company_ar','company_en','cr','tax'])if(!s.cfg[k])s.cfg[k]=D[k];
 return s}
const save=s=>{try{const pv=JSON.parse(localStorage.getItem(KEY)||'null');if(pv)stampRec(s,pv)}catch(e){}
 localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('cure.v1.mt',String(Date.now()));localStorage.setItem('cure.v1.dirty','1');if(window.cloudPush)cloudPush()};
/* بصمة وقت لكل سطر + أثر للحذف — عشان المزامنة تدمج بند بند بدل ما تستبدل */
function stampRec(s,pv){const now=Date.now(),strip=r=>{const c={};for(const k in r)if(k!=='_mt')c[k]=r[k];return JSON.stringify(c)};
 const colls=['customers','invoices','payments','tasks','products','returns'],old={};
 colls.forEach(c=>{old[c]=new Map(((pv&&pv[c])||[]).map(r=>[r.id,strip(r)]))});
 s._del=Array.isArray(s._del)?s._del:[];
 colls.forEach(c=>{const cur=Array.isArray(s[c])?s[c]:[];
  cur.forEach(r=>{const o=old[c].get(r.id);if(o===undefined||o!==strip(r))r._mt=now});
  ((pv&&pv[c])||[]).forEach(r=>{if(!cur.some(x=>x.id===r.id))s._del.push({c,id:r.id,mt:now})})});
 if(s._del.length>500)s._del=s._del.slice(-500);}
const cust=(s,id)=>s.customers.find(a=>a.id===id);
const PAYM=[['cash','كاش'],['vf','فودافون كاش'],['insta','إنستاباي'],['bank','تحويل بنكي'],['cheque','شيك']];
const payName=k=>{const f=PAYM.filter(x=>x[0]===k)[0];return f?f[1]:'كاش'};
const payOpts=sel=>PAYM.map(m=>'<option value="'+m[0]+'" '+(m[0]===(sel||'cash')?'selected':'')+'>'+m[1]+'</option>').join('');

const prod=(s,id)=>s.products.find(a=>a.id===id);
function ledger(s,id){const invs=s.invoices.filter(v=>v.customer_id===id).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const pays=s.payments.filter(p=>p.customer_id===id).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const rets=(s.returns||[]).filter(r=>r.customer_id===id).sort((x,y)=>String(x.date).localeCompare(String(y.date))||x.id-y.id),retV=rets.reduce((t,r)=>t+(+r.value||0),0),refV=rets.reduce((t,r)=>t+(+r.refund||0),0);
 const c0=cust(s,id),opening=r2(c0&&c0.openingDebt),inv=r2(invs.reduce((t,v)=>t+v.total,0)-retV),owed=inv+opening,paid=pays.reduce((t,p)=>t+p.amount,0)+invs.reduce((t,v)=>t+(+v.paid||0),0)-refV;
 return{invs,pays,rets,opening,inv,owed:r2(owed),paid:r2(paid),balance:r2(owed-paid)}}
const retIn=(s,f)=>r2((s.returns||[]).filter(r=>f(r.date)).reduce((t,r)=>t+(+r.value||0),0));
const tracked=p=>p&&p.stock!==undefined&&p.stock!==null&&p.stock!=='';
function adjStock(s,lines,sign){lines.forEach(l=>{const p=prod(s,l.pid);if(tracked(p))p.stock=r2((+p.stock||0)+sign*(+l.qty||0))})}
const retQty=(s,v,i)=>(s.returns||[]).filter(r=>r.invoice_id===v.id).reduce((t,r)=>t+((r.lines.find(x=>x.i===i)||{}).qty||0),0);
const lineAfter=l=>r2((+l.price||0)*(1-(+l.base||0)/100));
const lineVal=l=>r2((+l.qty||0)*lineAfter(l));
const invTotal=ls=>r2(ls.reduce((t,l)=>t+lineVal(l),0));

/* ===== التوجيه ===== */
const TABS={today:'اليوم',new:'فاتورة جديدة',invoices:'الفواتير',cust:'العملاء',debts:'المديونيات',aging:'أعمار الديون',due:'مطلوب تحصيله',coll:'التحصيلات',dep:'توريد',rep:'تقرير',settings:'الإعدادات'};
let invGov='',invArea='',collQ='',collGov='',collArea='',custGov='',custArea='',route='today',draft=null,custQ='',invQ='',collMonth=TODAY().slice(0,7),openId=null,editCust=null;
function go(r){if(r==='new'&&draft&&draft.editing)draft=null;route=r;window.scrollTo(0,0);render()}
function render(){const nav=document.getElementById('nav');
 nav.innerHTML=Object.entries(TABS).map(([k,v])=>'<button class="'+(route===k||route.startsWith(k+'-')?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 let h;
 if(route.startsWith('inv-'))h=VInvOne(+route.slice(4));
 else if(route.startsWith('cust-'))h=VCustOne(+route.slice(5));
 else if(route.startsWith('stmt-'))h=VStmt(+route.slice(5));
 else if(route.startsWith('ret-'))h=VRet(+route.slice(4));
 else h=({today:VToday,new:VNew,invoices:VInv,cust:VCust,debts:VDebts,aging:VAging,due:VDue,coll:VColl,dep:VDep,rep:VRep,collrep:VCollRep,settings:VSettings}[route]||VToday)();
 document.getElementById('app').innerHTML=h;if(route==='coll')collRender()}
function printAs(o){let e=document.getElementById('pg');if(!e){e=document.createElement('style');e.id='pg';document.head.appendChild(e)}
 e.textContent='@page{size:A4 '+o+';margin:10mm}';window.print()}

/* ===== اليوم ===== */
function VToday(){const s=store(),t=TODAY(),m=t.slice(0,7);
 const sales=(a)=>s.invoices.filter(v=>a(v.date)).reduce((x,v)=>x+v.total,0)-retIn(s,a);
 const coll=a=>s.payments.filter(p=>a(p.date)).reduce((x,p)=>x+p.amount,0)+s.invoices.filter(v=>a(v.date)).reduce((x,v)=>x+(+v.paid||0),0);
 const out=s.customers.reduce((x,c)=>x+Math.max(0,ledger(s,c.id).balance),0);
 const tg=+s.cfg.target||0,cm=coll(d=>mkey(d)===m);
 let h='<div class=wlcm>أهلاً'+(s.cfg.rep?' '+esc(s.cfg.rep):'')+' <small>· '+fdate(t)+'</small></div>'
 +'<div class=cards><div class=card><small>مبيعات النهارده</small><b>'+num(sales(d=>d===t))+'</b></div>'
 +'<div class=card><small>مبيعات '+mname(m)+'</small><b>'+num(sales(d=>mkey(d)===m))+'</b></div>'
 +'<div class=card><small>تحصيل '+mname(m)+'</small><b>'+num(cm)+'</b>'+(tg?'<div class=bar><i style="width:'+Math.min(100,Math.round(cm/tg*100))+'%"></i></div><small>'+Math.round(cm/tg*100)+'% من '+num(tg)+'</small>':'')+'</div>'
 +'<div class=card><small>مديونيات العملاء</small><b>'+num(out)+'</b></div></div>'
 +(function(){const np=s.products.filter(p=>p.active&&!(+p.price>0));return np.length?'<div class=warnbox>⚠ <b>'+np.length+' صنف سعرهم لسه متحددش</b> — '+np.map(p=>esc(p.name)).join(' · ')+' <button class="add sm" onclick="setSTab(\'co\');go(\'settings\')">حدد الأسعار</button></div>':''})()
 +alertsBox(s);
 /* مهام */
 const tasks=s.tasks.filter(x=>!x.done).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const late=tasks.filter(x=>x.date<t),now=tasks.filter(x=>x.date===t),soon=tasks.filter(x=>x.date>t).slice(0,8);
 const row=x=>'<div class=row><input type=checkbox onchange="doneTask('+x.id+')"><span class=g><b>'+esc(x.title)+'</b>'+(x.customer_id&&cust(s,x.customer_id)?' <small>· '+esc(cust(s,x.customer_id).name)+'</small>':'')+(x.date!==t?' <small class='+(x.date<t?'over':'hint')+'>'+fdate(x.date)+'</small>':'')+'</span><button class="x" onclick="delTask('+x.id+')">✕</button></div>';
 h+='<div class=sec><h3>▸ شغل النهارده</h3>'+(late.length?'<div class=over>متأخر</div>'+late.map(row).join(''):'')+(now.length?now.map(row).join(''):'<p class=hint>مفيش مهام النهارده. ضيف زيارة أو مهمة تحت.</p>')
 +(soon.length?'<div class=hint style="margin-top:8px">الأيام الجاية</div>'+soon.map(row).join(''):'')
 +'<form onsubmit="return addTask(this)" class=inl><input name=title placeholder="مهمة أو زيارة (مثلاً: زيارة مخزن النهضة)" required><select name=cid><option value="">— عميل (اختياري)</option>'+s.customers.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select><input name=date type=date value="'+t+'"><button class=add>＋ ضيف</button></form></div>';
 /* تحصيل مستحق */
 const day=+t.slice(8,10);
 const due=s.customers.map(c=>({c,L:ledger(s,c.id)})).filter(x=>x.L.balance>0&&(!x.c.collectDay||x.c.collectDay<=day)&&!x.L.pays.some(p=>mkey(p.date)===m)).sort((a,b)=>b.L.balance-a.L.balance).slice(0,8);
 h+='<div class=sec><h3>💰 محتاج تحصيل</h3>'+(due.length?due.map(x=>'<div class=row onclick="go(\'cust-'+x.c.id+'\')"><span class=g><b>'+esc(x.c.name)+'</b> <small>'+esc(locTxt(x.c))+(x.c.collectDay?' · يوم '+x.c.collectDay:'')+'</small></span><b class=over>'+num(x.L.balance)+'</b></div>').join('')+'<p class=hint>عملاء عليهم رصيد ولسه مدفعوش الشهر ده.</p>':'<p class=hint>مفيش حد متأخر دلوقتي 👍</p>')+'</div>';
 const _lb=localStorage.getItem(KEY+'.lastbk')||'',_bd=_lb?Math.round((new Date(TODAY()+'T00:00:00')-new Date(_lb+'T00:00:00'))/86400000):9999;
 if(_bd>=7)h+='<div class="sec noprint"><h3>🗎 نسخة احتياطية</h3><p class=hint>'+(_lb?'آخر نسخة احتياطية على الجهاز ده كانت '+fdate(_lb)+' (من '+_bd+' يوم).':'لسه ما خدتش نسخة احتياطية على الجهاز ده.')+' خد نسخة عشان لو الموبايل ضاع أو اتغير ما تخسرش حاجة.</p><button class="add sm" onclick="exportXlsx()">🗎 نزّل نسخة إكسل</button></div>';
 h+='<button class="add big" onclick="go(\'new\')">📋 فاتورة جديدة</button>';
 return h}
window.addTask=f=>{const s=store(),d=new FormData(f);s.tasks.push({id:nid(s,'tasks'),title:String(d.get('title')).trim(),customer_id:+d.get('cid')||null,date:d.get('date')||TODAY(),done:false});save(s);render();return false};
window.doneTask=id=>{const s=store(),t=s.tasks.find(x=>x.id===id);if(t)t.done=true;save(s);render()};
window.delTask=id=>{const s=store();s.tasks=s.tasks.filter(x=>x.id!==id);save(s);render()};

/* ===== فاتورة جديدة ===== */
function newLine(s,pid){const c=s.cfg,p=pid?prod(s,pid):null;return{pid:pid||'',name:p?p.name:'',expiry:p&&p.expiry?p.expiry:'',batch:p&&p.batch?p.batch:'',qty:1,price:p?p.price:0,base:+c.base,cash:+c.cash,bonus:+c.bonus}}
function VNew(){const s=store(),c=s.cfg;
 if(!draft)draft={customer_id:'',date:TODAY(),no:c.invno,note:'',paid:'',dc:{t:'pct',v:0},lines:[newLine(s,0)]};
 const d=draft;
 const opts='<option value="">— اختار العميل —</option>'+s.customers.map(a=>'<option value="'+a.id+'" '+(a.id==d.customer_id?'selected':'')+'>'+esc(a.name)+(locTxt(a)?' — '+esc(locTxt(a)):'')+'</option>').join('');
 const popts=l=>'<option value="">— صنف —</option>'+s.products.filter(p=>p.active||p.id==l.pid).map(p=>'<option value="'+p.id+'" '+(p.id==l.pid?'selected':'')+'>'+esc(p.name)+(tracked(p)?' (متاح '+num(p.stock)+')':'')+'</option>').join('');
 let h='<div class=wlcm>'+(d.editing?'✏ تعديل فاتورة':'📋 فاتورة جديدة')+' <small>· رقم '+esc(d.no)+'</small></div>'+(d.editing?'<p class=hint>غيّر العميل أو أي بيانات واضغط حفظ. المبيعات والأرصدة بتتحدث تلقائي. <button class="add sm grey" onclick="draft=null;go(\'invoices\')">إلغاء التعديل</button></p>':'');
 if(!s.customers.length)h+='<p class=hint>ضيف عميل الأول من تبويب «العملاء» (أو من الزر اللي جنب القائمة).</p>';
 h+='<div class=sec><div class=inl><select onchange="setD(\'customer_id\',this.value)" style="flex:3">'+opts+'</select><button class="add sm grey" onclick="draftNewCust()">＋ عميل</button></div>'
 +'<div class=inl><label class=fl>التاريخ<input type=date value="'+d.date+'" onchange="setD(\'date\',this.value)"></label><label class=fl>رقم الفاتورة<input value="'+esc(d.no)+'" oninput="setD(\'no\',this.value,1)"></label></div></div>';
 h+=discBox(s,d)+'<div id=lines>'+d.lines.map((l,i)=>lineHtml(l,i,popts(l))).join('')+'</div>'
 +'<button class="add grey" onclick="addLine()">＋ صنف تاني</button>'
 +'<div class=sec><label class=fl>مدفوع حالاً (اختياري)<input type=number step=0.01 min=0 value="'+esc(d.paid)+'" oninput="setD(\'paid\',this.value,1)"></label><input placeholder="ملاحظة (اختياري)" value="'+esc(d.note)+'" oninput="setD(\'note\',this.value,1)"></div>'
 +'<div class="panel tot"><span>الإجمالي</span><b id=dtot>'+num(invTotalDc(d.lines,d.dc))+'</b> جنيه</div>'
 +'<button class="add big" onclick="saveInv()">'+(d.editing?'🗎 حفظ التعديل':'🗎 حفظ الفاتورة وطباعتها')+'</button>';
 return h}
function lineHtml(l,i,po){const z=!l.price&&l.pid;
 return '<div class="line"><div class=inl><select onchange="pickProd('+i+',this.value)" style="flex:1">'+po+'</select><button class=x onclick="delLine('+i+')">✕</button></div>'
 +'<div class=g4><label class=fl>الصلاحية<input value="'+esc(dspM(l.expiry))+'" placeholder="MM/YYYY" inputmode="numeric" maxlength=7 onchange="var v=normM(this.value);this.value=dspM(v);setL('+i+',\'expiry\',v,1)"></label>'
 +'<label class=fl>التشغيلة<input value="'+esc(l.batch)+'" oninput="setL('+i+',\'batch\',this.value,1)"></label>'
 +'<label class=fl>الكمية<input type=number min=0 step=1 value="'+esc(l.qty)+'" oninput="setL('+i+',\'qty\')"></label>'
 +'<label class=fl>السعر'+(z?' <b class=over>⚠ حدده</b>':'')+'<input type=number min=0 step=0.01 value="'+esc(l.price)+'" oninput="setL('+i+',\'price\')"></label>'
 +'<label class=fl>الخصم الأساسي %<input type=number min=0 max=100 step=0.01 value="'+esc(l.base)+'" oninput="setL('+i+',\'base\')"></label>'
 +'<label class=fl>نقدي %<input type=number min=0 step=0.01 value="'+esc(l.cash)+'" oninput="setL('+i+',\'cash\',this.value,1)"></label>'
 +'<label class=fl>بونص %<input type=number min=0 step=0.01 value="'+esc(l.bonus)+'" oninput="setL('+i+',\'bonus\',this.value,1)"></label></div>'
 +'<div class=lv>بعد الخصم: <b id="la'+i+'">'+num(lineAfter(l))+'</b> × '+'<span id="lq'+i+'">'+esc(l.qty)+'</span> = <b id="lv'+i+'">'+num(lineVal(l))+'</b>'+(l.pid?' <button class="add sm grey" style="margin-inline-start:6px" title="تخزين التشغيلة والصلاحية اللي في السطر كافتراضي للصنف" onclick="saveDef('+i+')">💾 حفظ كافتراضي</button>':'')+'</div></div>'}
function refreshCalc(){draft.lines.forEach((l,i)=>{const a=document.getElementById('la'+i),q=document.getElementById('lq'+i),v=document.getElementById('lv'+i);if(a){a.textContent=num(lineAfter(l));q.textContent=l.qty;v.textContent=num(lineVal(l))}});const t=document.getElementById('dtot');if(t)t.textContent=num(invTotalDc(draft.lines,draft.dc));const dd=document.getElementById('ddis');if(dd)dd.textContent=num(discAmt(draft.dc,invTotal(draft.lines)))}
window.setD=(k,v,quiet)=>{if(k==='customer_id'){draft.customer_id=+v||'';const c0=cust(store(),draft.customer_id);draft.dc=(c0&&c0.discType&&+c0.discVal)?{t:c0.discType,v:+c0.discVal}:{t:'pct',v:0}}else draft[k]=v;if(!quiet&&k!=='date')render()};
window.setL=(i,k,v,quiet)=>{const e=event&&event.target;if(v===undefined)v=e.value;draft.lines[i][k]=(k==='qty'||k==='price'||k==='base')?(v===''?'':+v):v;refreshCalc()};
window.saveDef=i=>{const s=store(),l=draft.lines[i];if(!l||!l.pid)return;const p=prod(s,l.pid);if(!p)return;if(!confirm('تخزين «'+(l.batch||'—')+'» و«'+(fexp(l.expiry)||'—')+'» كافتراضي لصنف '+p.name+'؟'))return;p.batch=l.batch||'';p.expiry=l.expiry||'';save(s);alert('اتحفظ كافتراضي للصنف')};
window.pickProd=(i,pid)=>{const s=store(),old=draft.lines[i],n=newLine(s,+pid||0);n.qty=old.qty;draft.lines[i]=n;render()};
window.addLine=()=>{draft.lines.push(newLine(store(),0));render()};
window.delLine=i=>{draft.lines.splice(i,1);if(!draft.lines.length)draft.lines.push(newLine(store(),0));render()};
window.draftNewCust=()=>{editCust={id:0,back:'new'};route='cust';render()};
window.saveInv=()=>{const s=store(),d=draft;
 if(!d.customer_id){alert('اختار العميل الأول');return}
 const ls=d.lines.filter(l=>(l.pid||l.name)&&(+l.qty>0));
 if(!ls.length){alert('ضيف صنف واحد على الأقل بكمية');return}
 if(ls.some(l=>!(+l.price>0))&&!confirm('فيه صنف سعره صفر. تحفظ برضه؟ (تقدر تحدد سعره من الإعدادات)'))return;
 const inv={id:d.editing?0:nid(s,'invoices'),no:String(d.no||s.cfg.invno),date:d.date||TODAY(),customer_id:d.customer_id,note:d.note||'',paid:+d.paid||0,dc:{t:(d.dc&&d.dc.t)||'pct',v:+((d.dc&&d.dc.v)||0)},
  lines:ls.map(l=>({pid:l.pid,name:l.name||(prod(s,l.pid)||{}).name||'',expiry:l.expiry,batch:l.batch,qty:+l.qty,price:+l.price||0,base:+l.base||0,cash:l.cash,bonus:l.bonus})),total:0};
 inv.total=invTotalDc(inv.lines,inv.dc);
 let exv=d.editing?s.invoices.find(x=>x.id===d.editing):null;
 if(exv&&(s.returns||[]).some(r=>r.invoice_id===exv.id)){alert('الفاتورة دي عليها مرتجع. امسح المرتجع الأول لو عايز تعدلها.');return}
 if(exv)adjStock(s,exv.lines.filter(l=>l.sk),1);
 const low=inv.lines.filter(l=>{const p=prod(s,l.pid);return tracked(p)&&+l.qty>+p.stock});
 if(low.length&&!confirm('المخزون مش كفاية: '+low.map(l=>l.name+' (متاح '+num((prod(s,l.pid)||{}).stock)+')').join('، ')+'. تكمل برضه؟')){if(exv)adjStock(s,exv.lines.filter(l=>l.sk),-1);return}
 inv.lines.forEach(l=>{if(tracked(prod(s,l.pid)))l.sk=1});adjStock(s,inv.lines.filter(l=>l.sk),-1);
 if(d.editing){const ex=exv;if(ex){inv.id=ex.id;Object.assign(ex,inv);save(s);draft=null;go('inv-'+ex.id);return}}
 const no=+d.no;if(no&&no>=s.cfg.invno)s.cfg.invno=no+1;else if(!no)s.cfg.invno=(+s.cfg.invno||0)+1;
 s.invoices.push(inv);save(s);draft=null;go('inv-'+inv.id)};

/* ===== عرض/طباعة فاتورة ===== */
/* فاتورة الموبايل: أعمدة أقل، السعر والقيمة تحت اسم الصنف، والإجمالي بعرض الشاشة */
function minvHtml(s,v,cu){const c=s.cfg,dc=+((v.dc||{}).v)>0;
 const rows=v.lines.map(l=>{
  const sub=[l.expiry?'صلاحية '+fexp(l.expiry):'',l.batch?'تشغيلة '+esc(l.batch):'',(+l.base?'خصم '+num(l.base)+'%':''),(+l.cash>0?'نقدي '+num(l.cash)+'%':'')].filter(Boolean).join(' · ');
  return '<div class=mitem><div class=mname>'+esc(l.name)+'</div>'+(sub?'<div class=msub>'+sub+'</div>':'')
   +'<div class=mcalc><span>'+num(l.qty)+' × '+num(lineAfter(l))+'</span><b>'+num(lineVal(l))+'</b></div></div>'}).join('');
 return '<div class="minv mobonly">'
 +'<div class=mhead><img class=lw src="'+GWORD+'" alt=""><div class=mco><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+((c.cr||c.tax)?'<small>'+(c.cr?'س.ت '+esc(c.cr):'')+(c.cr&&c.tax?' · ':'')+(c.tax?'ب.ض '+esc(c.tax):'')+'</small>':'')+'</div>'
 +'<div class=mno><b>فاتورة</b><span>#'+esc(v.no||'')+'</span><span>'+fdate(v.date)+'</span></div></div>'
 +'<div class=mmeta><b>'+esc(cu.name||'')+'</b><span>'+esc(locTxt(cu))+'</span></div>'
 +'<div class=mitems>'+rows+'</div>'
 +'<div class=mtot>'+(dc?'<div><span>الإجمالي قبل خصم العميل</span><b>'+num(invTotal(v.lines))+'</b></div><div><span>خصم العميل ('+esc(dcTxt(v.dc))+')</span><b>-'+num(discAmt(v.dc,invTotal(v.lines)))+'</b></div>':'')
 +'<div class=grand><span>الإجمالي</span><b>'+num(v.total)+'</b></div></div>'
 +'<p class=mwords>'+esc(tafqeet(v.total))+'</p>'
 +(v.note?'<p class=mnote>ملاحظة: '+esc(v.note)+'</p>':'')
 +'<div class=msig><span>المندوب: '+esc(c.rep||'')+'</span><span>استلم: ____________</span></div></div>'}

function invHtml(s,v){const c=s.cfg,cu=cust(s,v.customer_id)||{name:'',area:''};
 if(window.invHtmlShared)return window.invHtmlShared(s,v,{logo:GWORD,fillTo:24,deskOnly:1,after:minvHtml(s,v,cu)});

 const rows=v.lines.map((l,i)=>'<tr'+(i%2?' class=alt':'')+'><td>'+(i+1)+'</td><td class=nm>'+esc(l.name)+'</td><td>'+esc(fexp(l.expiry))+'</td><td>'+esc(l.batch)+'</td><td>'+num(l.qty)+'</td><td>'+num(l.price)+'</td><td>'+num(l.base)+'%</td><td>'+(l.cash===''||l.cash==null?'':num(l.cash)+'%')+'</td><td>'+(l.bonus===''||l.bonus==null?'':num(l.bonus)+'%')+'</td><td>'+num(lineAfter(l))+'</td><td><b>'+num(lineVal(l))+'</b></td></tr>').join('');
 let fill='';for(let i=v.lines.length;i<6;i++)fill+='<tr'+(i%2?' class=alt':'')+'><td>&nbsp;</td>'+'<td></td>'.repeat(10)+'</tr>';
 return '<div class="pinvw deskonly"><div class=pinv>'
 +'<table class=ph><tr><td class=a><img class=lw src="'+GWORD+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+(c.address?'<small>'+esc(c.address)+(c.phone?' · '+esc(c.phone):'')+'</small>':'')+'</td><td class=b>فاتورة</td><td class=c>'+(c.cr?'<b>س.ت: <bdi dir=ltr>'+esc(c.cr)+'</bdi></b>':'')+(c.tax?'<b>ب.ض: <bdi dir=ltr>'+esc(c.tax)+'</bdi></b>':'')+'</td></tr></table>'
 +'<table class=pi><tr><th>اسم العميل</th><td><b>'+esc(cu.name)+'</b></td><th>التاريخ</th><td>'+fdate(v.date)+'</td></tr><tr><th>المنطقة</th><td>'+esc(locTxt(cu))+'</td><th>رقم الفاتورة</th><td>'+esc(v.no||'')+'</td></tr></table>'
 +'<table class=pt><thead><tr><th>م</th><th>الصنف</th><th>الصلاحية</th><th>التشغيلة</th><th>الكمية</th><th>السعر</th><th>الخصم الأساسي</th><th>نقدي</th><th>بونص</th><th>السعر بعد الخصم</th><th>القيمة</th></tr></thead><tbody>'+rows+fill+'</tbody></table>'
 +'<table class=ptot>'+(+((v.dc||{}).v)>0?'<tr><td class=l>الإجمالي قبل خصم العميل</td><td class=w></td><td class=n>'+num(invTotal(v.lines))+'</td></tr><tr><td class=l>خصم العميل ('+esc(dcTxt(v.dc))+')</td><td class=w></td><td class=n>-'+num(discAmt(v.dc,invTotal(v.lines)))+'</td></tr>':'')+'<tr><td class=l>الإجمالي</td><td class=w>'+esc(tafqeet(v.total))+'</td><td class=n>'+num(v.total)+'</td></tr></table>'
 +(v.note?'<p class=pnote>ملاحظة: '+esc(v.note)+'</p>':'')
 +'<table class=ps><tr><th>اسم المندوب</th><th>اسم مستلم البضاعة</th><th>ختم المكان</th></tr><tr><td>'+esc(c.rep||'')+'</td><td></td><td></td></tr></table></div></div>'+minvHtml(s,v,cu)}
function VInvOne(id){const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return '<p>الفاتورة مش موجودة.</p>';
 const L=ledger(s,v.customer_id);
 return '<div class="noprint bar2"><button class=add onclick="printAs(\'portrait\')">🖨 طباعة</button> <button class="add grey" onclick="go(\'invoices\')">كل الفواتير</button> <button class="add grey" onclick="go(\'new\')">＋ فاتورة جديدة</button> <button class="add grey" onclick="editInv('+id+')">✏ تعديل</button> <button class="add grey" onclick="delInv('+id+')">🗑 حذف</button></div>'
 +invHtml(s,v)+retBox(s,v)+'<p class="hint noprint">رصيد العميل دلوقتي: <b>'+num(L.balance)+'</b> جنيه</p>'}
function retBox(s,v){const rs=(s.returns||[]).filter(r=>r.invoice_id===v.id);return '<div class="sec noprint"><h3>↩ المرتجعات</h3>'+(rs.length?rs.map(r=>'<div class=row><span class=g>'+fdate(r.date)+' <small>'+r.lines.map(x=>esc((v.lines[x.i]||{}).name||'')+' × '+num(x.qty)).join('، ')+(r.refund?' · اتردّ '+num(r.refund)+' جنيه':'')+'</small></span><b>'+num(r.value)+'</b><button class=x onclick="delRet('+r.id+')">✕</button></div>').join(''):'<p class=hint>مفيش مرتجع على الفاتورة دي.</p>')+'<button class="add sm" onclick="go(\'ret-'+v.id+'\')">↩ مرتجع جديد</button></div>'}
let retD=null;
function VRet(id){const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return '<p>الفاتورة مش موجودة.</p>';
 if(!retD||retD.id!==id)retD={id,date:TODAY(),q:v.lines.map(()=>''),refund:'',rtouched:false,note:''};
 const rows=v.lines.map((l,i)=>{const mx=(+l.qty||0)-retQty(s,v,i);return '<div class=line><div class=lv><b>'+esc(l.name)+'</b> · اتباع '+num(l.qty)+' · اتردّ قبل كده '+num(retQty(s,v,i))+' · بعد الخصم '+num(lineAfter(l))+'</div><label class=fl>كمية المرتجع (لحد '+num(mx)+')<input type=number min=0 max='+mx+' step=1 value="'+esc(retD.q[i])+'" oninput="setRq('+i+',this.value)"></label></div>'}).join('');
 return '<div class=wlcm>↩ مرتجع من فاتورة #'+esc(v.no)+'</div>'+rows+'<div class=sec><label class=fl>تاريخ المرتجع<input type=date value="'+retD.date+'" onchange="retD.date=this.value"></label><div class="panel tot"><span>قيمة المرتجع</span><b id=rval>'+num(retValNow(s,v))+'</b> جنيه</div><label class=fl>المبلغ اللي اتردّ للعميل فلوس (لو كان دفع)<input id=rref type=number min=0 step=0.01 value="'+esc(retD.refund)+'" oninput="retD.refund=this.value;retD.rtouched=true"></label><p class=hint id=rhint></p><input placeholder="ملاحظة (اختياري)" value="'+esc(retD.note)+'" oninput="retD.note=this.value"></div><button class="add big" onclick="saveRet('+id+')">🗎 حفظ المرتجع</button> <button class="add grey" onclick="retD=null;go(\'inv-'+id+'\')">إلغاء</button>'}
function retValNow(s,v){return r2(v.lines.reduce((t,l,i)=>t+(+retD.q[i]||0)*lineAfter(l),0))}
function suggestRefund(s,v,val){const prev=(s.returns||[]).filter(r=>r.invoice_id===v.id),pv=prev.reduce((t,r)=>t+r.value,0),pr=prev.reduce((t,r)=>t+r.refund,0);const over=(+v.paid||0)-pr-(v.total-pv-val);return r2(Math.max(0,Math.min(val,over)))}
window.setRq=(i,val)=>{const s=store(),v=s.invoices.find(x=>x.id===retD.id);retD.q[i]=val===''?'':+val;const rv=retValNow(s,v);document.getElementById('rval').textContent=num(rv);const sg=suggestRefund(s,v,rv);if(!retD.rtouched){retD.refund=sg?String(sg):'';document.getElementById('rref').value=retD.refund}document.getElementById('rhint').textContent=sg?'المقترح للرد: '+num(sg)+' جنيه (اللي اتدفع زيادة عن الفاتورة بعد المرتجع)':''};
window.saveRet=id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v||!retD)return;const lines=[];v.lines.forEach((l,i)=>{const q=+retD.q[i]||0;if(q>0){if(q>(+l.qty||0)-retQty(s,v,i)){alert('كمية المرتجع أكبر من المتاح لـ '+l.name);lines.length=-1}else lines.push({i,qty:q})}});
 if(lines.length===-1||!lines.length){if(lines.length===0)alert('اكتب كمية المرتجع');return}
 const value=r2(lines.reduce((t,x)=>t+x.qty*lineAfter(v.lines[x.i]),0)),refund=r2(+retD.refund||0);
 if(refund>value&&!confirm('المبلغ المردود أكبر من قيمة المرتجع. تكمل؟'))return;
 if(refund>(+v.paid||0)&&!confirm('المبلغ المردود أكبر من اللي اتدفع مع الفاتورة. تكمل؟'))return;
 s.returns.push({id:nid(s,'returns'),invoice_id:id,customer_id:v.customer_id,date:retD.date||TODAY(),lines,value,refund,note:retD.note||''});
 adjStock(s,lines.map(x=>({pid:v.lines[x.i].pid,qty:x.qty})),1);retD=null;save(s);go('inv-'+id)};
window.delRet=rid=>{if(!confirm('تمسح المرتجع ده؟ المخزون والرصيد هيرجعوا زي ما كانوا.'))return;const s=store(),r=(s.returns||[]).find(x=>x.id===rid);if(!r)return;const v=s.invoices.find(x=>x.id===r.invoice_id);if(v)adjStock(s,r.lines.map(x=>({pid:(v.lines[x.i]||{}).pid,qty:x.qty})),-1);s.returns=s.returns.filter(x=>x.id!==rid);save(s);render()};
window.delInv=id=>{const s=store(),v=s.invoices.find(x=>x.id===id),rs=(s.returns||[]).filter(r=>r.invoice_id===id);if(!confirm(rs.length?'الفاتورة دي عليها مرتجع وهيتمسح معاها. تحذف؟':'تحذف الفاتورة دي؟'))return;
 if(v){rs.forEach(r=>adjStock(s,r.lines.map(x=>({pid:(v.lines[x.i]||{}).pid,qty:x.qty})),-1));adjStock(s,v.lines.filter(l=>l.sk),1);s.returns=(s.returns||[]).filter(r=>r.invoice_id!==id)}
 s.invoices=s.invoices.filter(x=>x.id!==id);save(s);go('invoices')};
window.editInv=id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 draft={customer_id:v.customer_id,date:v.date,no:v.no,note:v.note,paid:v.paid||'',dc:v.dc?{t:v.dc.t,v:v.dc.v}:{t:'pct',v:0},lines:v.lines.map(l=>({...l})),editing:id};route='new';render()};


function fCenters(s,g){const set=new Set(g?centersOf(s,g):[].concat(...s.govs.map(x=>x.centers)));s.customers.forEach(c=>{if(c.area&&(!g||c.gov===g))set.add(c.area)});return [...set].sort((a,b)=>a.localeCompare(b,'ar'))}
function locBar(g,a,gf,af){const s=store();return '<div class=sfbar><select onchange="'+gf+'(this.value)" style="flex:1"><option value="">كل المحافظات</option>'+s.govs.map(x=>'<option '+(x.name===g?'selected':'')+' value="'+esc(x.name)+'">'+esc(x.name)+'</option>').join('')+'</select><select onchange="'+af+'(this.value)" style="flex:1"><option value="">كل المراكز</option>'+fCenters(s,g).map(x=>'<option '+(x===a?'selected':'')+' value="'+esc(x)+'">'+esc(x)+'</option>').join('')+'</select></div>'}
function invFilter(s){const q=invQ.trim().toLowerCase();let list=s.invoices.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 if(invGov||invArea)list=list.filter(v=>{const c=cust(s,v.customer_id)||{};return (!invGov||c.gov===invGov)&&(!invArea||c.area===invArea)});
 if(q)list=list.filter(v=>((cust(s,v.customer_id)||{}).name||'').toLowerCase().includes(q)||String(v.no).includes(q));return list}
function invCnt(s,list){const t=r2(list.reduce((a,v)=>a+(+v.total||0),0));return '· '+(list.length===s.invoices.length?list.length:list.length+' من '+s.invoices.length)+' فاتورة · إجمالي '+num(t)}
window.setInvGov=v=>{invGov=v;invArea='';render()};
window.setInvArea=v=>{invArea=v;render()};
function VInv(){const s=store(),list=invFilter(s);
 return '<div class=wlcm>📋 الفواتير <small id=cnt>'+invCnt(s,list)+'</small></div><div class=sfbar><input placeholder="بحث بالعميل أو رقم الفاتورة" value="'+esc(invQ)+'" oninput="invQ=this.value;renderKeep()"></div>'+locBar(invGov,invArea,'setInvGov','setInvArea')+'<div id=lst>'+invList(s,list)+'</div>'}
function invList(s,list){return list.length?list.map(v=>{const c=cust(s,v.customer_id)||{name:'؟'};return '<div class=row onclick="go(\'inv-'+v.id+'\')"><b class=no>#'+esc(v.no)+'</b><span class=g>'+esc(c.name)+'<br><small>'+fdate(v.date)+' · '+v.lines.length+' صنف</small></span><b>'+num(v.total)+'</b><button class="add sm" onclick="event.stopPropagation();editInv('+v.id+')">✏ تعديل</button><button class="add sm del" onclick="event.stopPropagation();delInv('+v.id+')">🗑 مسح</button></div>'}).join(''):'<p class=hint>مفيش فواتير لسه.</p>'}
window.renderKeep=()=>{const s=store();let el=document.getElementById('lst');if(!el)return render();const cn=document.getElementById('cnt');
 if(route==='invoices'){const list=invFilter(s);el.innerHTML=invList(s,list);if(cn)cn.textContent=invCnt(s,list)}
 else{el.innerHTML=custList(s);if(cn)cn.textContent=custCnt(s)}};

/* ===== العملاء ===== */
function govNames(s){return s.govs.map(g=>g.name)}
function centersOf(s,g){const x=s.govs.filter(y=>y.name===g)[0];return x?x.centers.slice().sort((a,b)=>a.localeCompare(b,'ar')):[ ]}
function addCenterTo(s,g,c){const x=s.govs.filter(y=>y.name===g)[0];if(x&&c&&x.centers.indexOf(c)<0)x.centers.push(c)}
function locTxt(c){return [c.gov,c.area].filter(Boolean).join(' · ')}
function custRows(s){const q=custQ.trim().toLowerCase();return s.customers.map(c=>({c,L:ledger(s,c.id)})).filter(x=>!custGov||x.c.gov===custGov).filter(x=>!custArea||x.c.area===custArea).filter(x=>!q||(x.c.name+' '+(x.c.gov||'')+' '+(x.c.area||'')+' '+(x.c.phone||'')).toLowerCase().includes(q)).sort((a,b)=>b.L.balance-a.L.balance||a.c.name.localeCompare(b.c.name,'ar'));}
function custCnt(s){const r=custRows(s),d=r2(r.reduce((a,x)=>a+Math.max(0,x.L.balance),0));return '· '+(r.length===s.customers.length?r.length:r.length+' من '+s.customers.length)+' عميل · عليهم '+num(d)}
function custList(s){
 let list=custRows(s);
 return list.length?list.map(x=>'<div class=row onclick="go(\'cust-'+x.c.id+'\')"><span class=g><b>'+esc(x.c.name)+'</b> <span class=tag>'+esc(x.c.type||'')+'</span><br><small>'+esc(locTxt(x.c))+(x.c.phone?' · '+esc(x.c.phone):'')+'</small></span><b class="'+(x.L.balance>0?'over':'')+'">'+num(x.L.balance)+'</b></div>').join(''):'<p class=hint>ضيف أول عميل من الزر فوق.</p>'}
function custForm(c){const t=c.id?c:{type:TYPES[0]};
 return '<form class="sec cform" onsubmit="return saveCust(this,'+(c.id||0)+')"><h3>'+(c.id?'تعديل عميل':'عميل جديد')+'</h3><input name=name placeholder="اسم العميل" required value="'+esc(c.name||'')+'">'
 +'<select name=type>'+TYPES.map(x=>'<option '+(x===t.type?'selected':'')+'>'+x+'</option>').join('')+'</select>'
 +govAreaSelect(c.gov||'',c.area||'')+'<input name=phone type=tel placeholder="التليفون" value="'+esc(c.phone||'')+'"><input name=address list=addrs placeholder="العنوان (اختار من القايمة أو اكتب جديد)" value="'+esc(c.address||'')+'" autocomplete=off><datalist id=addrs>'+addrList().map(a=>'<option value="'+esc(a)+'">').join('')+'</datalist>'
 +'<label class=fl>مديونية قديمة / رصيد سابق (جنيه، لو عليه فلوس قبل البرنامج)<input name=open type=number step=0.01 min=0 value="'+esc(c.openingDebt||'')+'"></label><label class=fl>يوم التحصيل الشهري (1-28، اختياري)<input name=day type=number min=1 max=28 value="'+esc(c.collectDay||'')+'"></label><input name=note placeholder="ملاحظات" value="'+esc(c.note||'')+'">'
 +'<div class=inl><label class=fl>خصم افتراضي — النوع<select name=dtype><option value="">بدون خصم</option><option value=pct '+((c.discType||'')==='pct'?'selected':'')+'>نسبة %</option><option value=amt '+((c.discType||'')==='amt'?'selected':'')+'>مبلغ (جنيه)</option></select></label><label class=fl>قيمة الخصم<input name=dval type=number step=0.01 min=0 value="'+esc(c.discVal||'')+'"></label></div>'+'<div class=inl><button class=add>حفظ</button><button type=button class="add grey" onclick="cancelCust()">إلغاء</button></div></form>'}
function addrList(){const s=store();return [...new Set(s.customers.map(c=>String(c.address||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'))}
function govAreaSelect(gov,cur){const s=store(),G=govNames(s),g=G.indexOf(gov)>-1?gov:(G[0]||'');
 return '<label class=fl>المحافظة<select name=gov onchange="setGov(this)">'+G.map(x=>'<option '+(x===g?'selected':'')+' value="'+esc(x)+'">'+esc(x)+'</option>').join('')+'</select></label>'
 +'<label class=fl>المركز / المدينة<select name=areasel id=csel onchange="areaSel(this)"><option value="">— اختار المركز —</option>'+centersOf(s,g).map(a=>'<option '+(a===cur?'selected':'')+' value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'<option value="__new">＋ مركز جديد...</option></select></label><input name=areanew placeholder="اكتب اسم المركز الجديد" style="display:none">'}
window.setGov=sel=>{const s=store(),cs=centersOf(s,sel.value),c=document.getElementById('csel');if(!c)return;
 c.innerHTML='<option value="">— اختار المركز —</option>'+cs.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('')+'<option value="__new">＋ مركز جديد...</option>';
 const n=sel.form&&sel.form.elements.areanew;if(n){n.style.display='none';n.value=''}};
window.areaSel=sel=>{const n=sel.form.elements.areanew;n.style.display=sel.value==='__new'?'':'none';if(sel.value==='__new')n.focus()};
function VCust(){const s=store();
 if(editCust)return custForm(editCust.id?cust(s,editCust.id)||{}:{});
 return '<div class=wlcm>العملاء <small id=cnt>'+custCnt(s)+'</small></div><div class=sfbar><input placeholder="بحث بالاسم أو المنطقة أو التليفون" value="'+esc(custQ)+'" oninput="custQ=this.value;renderKeep()"><button class="add sm" onclick="editCust={id:0};render()">＋ عميل</button></div><div class=sfbar><select onchange="setCustGov(this.value)" style="flex:1"><option value="">كل المحافظات</option>'+s.govs.map(g=>'<option '+(g.name===custGov?'selected':'')+' value="'+esc(g.name)+'">'+esc(g.name)+'</option>').join('')+'</select><select onchange="custArea=this.value;renderKeep()" style="flex:1"><option value="">كل المراكز</option>'+fCenters(s,custGov).map(a=>'<option '+(a===custArea?'selected':'')+' value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select></div><div id=lst>'+custList(s)+'</div>'}
window.setCustGov=v=>{custGov=v;custArea='';render()};
window.cancelCust=()=>{const b=editCust&&editCust.back;editCust=null;route=b||route;render()};
window.saveCust=(f,id)=>{const s=store(),d=new FormData(f),back=editCust&&editCust.back;
 const gsel=String(d.get('gov')||'').trim();
 const o={name:String(d.get('name')).trim(),type:d.get('type'),gov:gsel,area:d.get('areasel')==='__new'?String(d.get('areanew')||'').trim():String(d.get('areasel')||'').trim(),phone:String(d.get('phone')).trim(),address:String(d.get('address')).trim(),collectDay:+d.get('day')||0,openingDebt:r2(d.get('open')),discType:String(d.get('dtype')||''),discVal:r2(d.get('dval')),note:String(d.get('note')).trim()};
 if(o.area&&!s.areas.includes(o.area))s.areas.push(o.area);if(o.gov&&o.area)addCenterTo(s,o.gov,o.area);
 let cid=id;if(id)Object.assign(cust(s,id),o);else{cid=nid(s,'customers');s.customers.push({id:cid,...o})}
 save(s);editCust=null;if(back==='new'&&draft){draft.customer_id=cid;route='new'}else if(id)route='cust-'+id;render();return false};
function VCustOne(id){const s=store(),c=cust(s,id);if(!c)return '<p>العميل مش موجود.</p>';const L=ledger(s,id);
 if(editCust&&editCust.id===id)return custForm(c);
 let h='<div class=wlcm>'+esc(c.name)+' <small>· '+esc(c.type||'')+(locTxt(c)?' · '+esc(locTxt(c)):'')+'</small></div>'
 +'<div class=cards>'+(L.opening?'<div class=card><small>رصيد سابق (قديم)</small><b>'+num(L.opening)+'</b></div>':'')+'<div class=card><small>فواتير جديدة</small><b>'+num(L.inv)+'</b></div><div class=card><small>المدفوع</small><b>'+num(L.paid)+'</b></div><div class=card><small>الرصيد المتبقي</small><b class="'+(L.balance>0?'over':'')+'">'+num(L.balance)+'</b></div></div>'
 +'<div class=bar2>'+(c.phone?'<a class="add sm" href="tel:'+esc(c.phone)+'">☎ اتصال</a>  ':'')
 +'<button class="add sm" onclick="waPick('+id+')">✉ واتساب تذكير</button> <button class="add sm" onclick="newInvFor('+id+')">📋 فاتورة</button> <button class="add sm" onclick="openPay='+id+';go(\'coll\')">💰 تحصيل</button> <button class="add sm grey" onclick="go(\'stmt-'+id+'\')">كشف حساب</button> <button class="add sm grey" onclick="editCust={id:'+id+'};render()">✏ تعديل</button> <button class="add sm grey" onclick="delCust('+id+')">🗑</button></div>';
 if(c.address||c.note||c.collectDay)h+='<p class=hint>'+esc(c.address||'')+(c.collectDay?' · تحصيل يوم '+c.collectDay+' من الشهر':'')+(c.note?' · '+esc(c.note):'')+(c.discType&&+c.discVal?' · خصم افتراضي '+dcTxt({t:c.discType,v:c.discVal}):'')+'</p>';
 h+='<div class=sec><h3>الفواتير</h3>'+(L.invs.length?L.invs.slice().reverse().map(v=>'<div class=row onclick="go(\'inv-'+v.id+'\')"><b class=no>#'+esc(v.no)+'</b><span class=g>'+fdate(v.date)+'</span><b>'+num(v.total)+'</b></div>').join(''):'<p class=hint>لا يوجد.</p>')+'</div>'
 +'<div class=sec><h3>التحصيلات</h3>'+(L.pays.length?L.pays.slice().reverse().map(p=>'<div class=row><span class=g>'+fdate(p.date)+' <small>'+esc(p.note||'')+'</small></span><b>'+num(p.amount)+'</b><button class=x onclick="delPay('+p.id+')">✕</button></div>').join(''):'<p class=hint>لا يوجد.</p>')+'</div>';
 return h}
window.newInvFor=id=>{const s0=store(),c0=cust(s0,id);draft={customer_id:id,date:TODAY(),no:s0.cfg.invno,note:'',paid:'',dc:(c0&&c0.discType&&+c0.discVal)?{t:c0.discType,v:+c0.discVal}:{t:'pct',v:0},lines:[newLine(s0,0)]};go('new')};
window.delCust=id=>{const s=store();if(s.invoices.some(v=>v.customer_id===id)||s.payments.some(p=>p.customer_id===id)){alert('العميل ده عليه فواتير أو تحصيلات. مينفعش يتحذف.');return}
 if(!confirm('تحذف العميل؟'))return;s.customers=s.customers.filter(c=>c.id!==id);save(s);go('cust')};
function VStmt(id){const s=store(),c=cust(s,id);if(!c)return '';const L=ledger(s,id);
 const ev=[];if(L.opening)ev.push({d:'0000',t:'رصيد سابق (مديونية قديمة)',dr:L.opening,cr:0,o:-1});L.invs.forEach(v=>{ev.push({d:v.date,t:'فاتورة #'+v.no,dr:v.total,cr:+v.paid||0,o:v.id})});L.pays.forEach(p=>ev.push({d:p.date,t:'تحصيل'+(p.note?' — '+p.note:''),dr:0,cr:p.amount,o:1e9+p.id}));L.rets.forEach(r=>{const iv=s.invoices.find(x=>x.id===r.invoice_id);ev.push({d:r.date,t:'مرتجع فاتورة #'+(iv?iv.no:'')+(r.refund?' (اتردّ '+num(r.refund)+')':''),dr:r.refund||0,cr:r.value,o:2e9+r.id})});
 ev.sort((a,b)=>String(a.d).localeCompare(String(b.d))||a.o-b.o);let bal=0;
 const rows=ev.map(e=>{bal=r2(bal+e.dr-e.cr);return '<tr><td>'+(e.d==='0000'?'—':fdate(e.d))+'</td><td class=nm>'+esc(e.t)+'</td><td>'+(e.dr?num(e.dr):'')+'</td><td>'+(e.cr?num(e.cr):'')+'</td><td><b>'+num(bal)+'</b></td></tr>'}).join('');
 return '<div class="noprint bar2"><button class=add onclick="printAs(\'portrait\')">🖨 طباعة / PDF</button> <button class=add onclick="waStmt('+id+')">✉ واتساب</button> <button class="add grey" onclick="shareStmt('+id+')">📤 مشاركة</button> <button class="add grey" onclick="waPick('+id+')">⏱ تذكير</button> <button class="add grey" onclick="go(\'cust-'+id+'\')">رجوع</button></div><p class="hint noprint">للحصول على PDF: اضغط «طباعة / PDF» واختار «حفظ كـ PDF».</p>'
 +'<div class="pinvw stm"><div class=pinv><table class=ph><tr><td class=a><img class=lw src="'+GWORD+'" alt=""><b>'+esc(s.cfg.company_ar)+'</b><small>'+esc(s.cfg.company_en)+'</small></td><td class=b>كشف حساب</td><td class=c>'+(s.cfg.cr?'<b>س.ت: <bdi dir=ltr>'+esc(s.cfg.cr)+'</bdi></b>':'')+(s.cfg.tax?'<b>ب.ض: <bdi dir=ltr>'+esc(s.cfg.tax)+'</bdi></b>':'')+'</td></tr></table>'
 +'<table class=pi><tr><th>العميل</th><td><b>'+esc(c.name)+'</b></td><th>التاريخ</th><td>'+fdate(TODAY())+'</td></tr></table>'
 +'<table class=pt><thead><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead><tbody>'+rows+'</tbody></table>'
 +'<table class=ptot><tr><td class=l>الرصيد المستحق</td><td class=w>'+esc(tafqeet(Math.max(0,L.balance)))+'</td><td class=n>'+num(L.balance)+'</td></tr></table></div></div>'}

/* ===== المديونيات ===== */
let debtGov='',debtArea='',debtAddr='',debtQ='';
function debtRows(s){const t=TODAY(),q=debtQ.trim().toLowerCase();
 return s.customers.map(c=>({c,L:ledger(s,c.id)})).filter(x=>x.L.balance>0).filter(x=>!debtGov||x.c.gov===debtGov).filter(x=>!debtArea||x.c.area===debtArea).filter(x=>!debtAddr||(x.c.address||'')===debtAddr).filter(x=>!q||(x.c.name+' '+(x.c.gov||'')+' '+(x.c.area||'')).toLowerCase().includes(q)).sort((a,b)=>b.L.balance-a.L.balance)
 .map(x=>{const lp=x.L.pays[x.L.pays.length-1];const old=x.L.invs.length?x.L.invs[0].date:'';return{...x,last:lp?lp.date:'',old}})}
function VDebts(){const s=store(),rows=debtRows(s),tot=r2(rows.reduce((a,r)=>a+r.L.balance,0));
 let h='<div class=wlcm>📋 المديونيات <small>· مين عليه فلوس</small></div><div class=cards><div class=card><small>إجمالي المديونيات</small><b class=over id=dtot>'+num(tot)+'</b></div><div class=card><small>عدد العملاء المدينين</small><b id=dcnt>'+rows.length+'</b></div></div>'
 +'<div class=sfbar><input placeholder="بحث بالعميل" value="'+esc(debtQ)+'" oninput="debtQ=this.value;renderDebts()"><select onchange="setDebtGov(this.value)"><option value="">كل المحافظات</option>'+s.govs.map(g=>'<option '+(g.name===debtGov?'selected':'')+' value="'+esc(g.name)+'">'+esc(g.name)+'</option>').join('')+'</select></div>'
 +'<div class=sfbar><select onchange="setDebtArea(this.value)" style="flex:1"><option value="">كل المراكز</option>'+fCenters(s,debtGov).map(a=>'<option '+(a===debtArea?'selected':'')+' value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select><select onchange="debtAddr=this.value;render()" style="flex:1"><option value="">كل العناوين</option>'+[...new Set(s.customers.filter(c=>(!debtGov||c.gov===debtGov)&&(!debtArea||c.area===debtArea)&&c.address&&ledger(s,c.id).balance>0).map(c=>c.address))].sort((a,b)=>a.localeCompare(b,'ar')).map(a=>'<option '+(a===debtAddr?'selected':'')+' value="'+esc(a)+'">'+esc(a)+'</option>').join('')+'</select></div>'
 +'<div class="bar2 noprint"><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة القايمة</button></div><div id=dl>'+debtList(rows)+'</div>';
 return h}
function debtList(rows){if(!rows.length)return '<p class=hint>مفيش مديونيات 👍</p>';
 const G={};rows.forEach(r=>{const g=r.c.gov||'بدون محافظة';(G[g]=G[g]||{});const a=r.c.area||'بدون مركز';(G[g][a]=G[g][a]||[]).push(r)});
 const sum=a=>r2(a.reduce((x,r)=>x+r.L.balance,0));
 const gtot=g=>r2(Object.keys(G[g]).reduce((x,k)=>x+sum(G[g][k]),0));
 return Object.keys(G).sort((a,b)=>gtot(b)-gtot(a)).map(g=>'<div class=ghtop><span>'+esc(g)+'</span><b>'+num(gtot(g))+'</b></div>'+Object.keys(G[g]).sort((a,b)=>sum(G[g][b])-sum(G[g][a])).map(a=>'<div class=ghead><span>'+esc(a)+' <small>· '+G[g][a].length+' عميل</small></span><b>'+num(sum(G[g][a]))+'</b></div>'+debtItems(G[g][a])).join('')).join('')}
function debtItems(rows){return rows.map(r=>{const c=r.c;return '<div class=dcard><div class=row onclick="go(\'cust-'+c.id+'\')"><span class=g><b>'+esc(c.name)+'</b> <br><small>'+(c.address?'🏠 '+esc(c.address)+' · ':'')+(r.last?'آخر دفعة: '+fdate(r.last):'لسه مدفعش')+(r.old?' · أقدم فاتورة: '+fdate(r.old):'')+(c.collectDay?' · تحصيل يوم '+c.collectDay:'')+'</small></span><b class=over>'+num(r.L.balance)+'</b></div>'
 +'<div class="bar2 noprint">'+(c.phone?'<a class="add sm" href="tel:'+esc(c.phone)+'">اتصال</a><button class="add sm" onclick="waPick('+c.id+')">واتساب</button>':'')
 +'<button class="add sm" onclick="openPay='+c.id+';go(\'coll\')">💰 تحصيل</button><button class="add sm grey" onclick="go(\'stmt-'+c.id+'\')">كشف حساب</button></div></div>'}).join('')}
window.setDebtGov=v=>{debtGov=v;debtArea='';debtAddr='';render()};
window.setDebtArea=v=>{debtArea=v;debtAddr='';render()};
window.renderDebts=()=>{const el=document.getElementById('dl'),rows=debtRows(store());if(el)el.innerHTML=debtList(rows);const a=document.getElementById('dtot'),b=document.getElementById('dcnt');if(a)a.textContent=num(r2(rows.reduce((x,r)=>x+r.L.balance,0)));if(b)b.textContent=rows.length}

/* ===== التحصيلات ===== */
let openPay=null;
function VColl(){const s=store(),m=collMonth,t=TODAY();
 const pays=s.payments.filter(p=>mkey(p.date)===m);
 const inl=s.invoices.filter(v=>mkey(v.date)===m&&v.paid>0);
 const total=r2(pays.reduce((x,p)=>x+p.amount,0)+inl.reduce((x,v)=>x+v.paid,0));
 const sales=r2(s.invoices.filter(v=>mkey(v.date)===m).reduce((x,v)=>x+v.total,0)-retIn(s,d=>mkey(d)===m));
 const tg=+s.cfg.target||0;
 const rows=s.customers.map(c=>({c,L:ledger(s,c.id)})).map(x=>({...x,cm:r2(x.L.pays.filter(p=>mkey(p.date)===m).reduce((a,p)=>a+p.amount,0)+x.L.invs.filter(v=>mkey(v.date)===m).reduce((a,v)=>a+(+v.paid||0),0))})).filter(x=>x.L.balance>0||x.cm>0).sort((a,b)=>b.L.balance-a.L.balance);
 const out=r2(rows.reduce((x,r)=>x+Math.max(0,r.L.balance),0));window._collRows=rows;
 let h='<div class=wlcm>💰 التحصيلات الشهرية</div><div class=sfbar><button class="add sm" onclick="shiftM(-1)">›</button><b style="flex:1;text-align:center">'+mname(m)+'</b><button class="add sm" onclick="shiftM(1)">‹</button></div><div class="bar2 noprint"><button class="add sm grey" onclick="crMonth(0);go(\'collrep\')">🗎 كشف التحصيلات PDF</button></div>'
 +'<div class=cards><div class=card><small>اتحصّل الشهر ده</small><b>'+num(total)+'</b>'+(tg?'<div class=bar><i style="width:'+Math.min(100,Math.round(total/tg*100))+'%"></i></div><small>'+Math.round(total/tg*100)+'% من هدف '+num(tg)+'</small>':'<small class=hint>حدد هدف شهري من الإعدادات</small>')+'</div>'
 +'<div class=card><small>مبيعات الشهر</small><b>'+num(sales)+'</b></div><div class=card><small>إجمالي المتبقي عند العملاء</small><b class=over>'+num(out)+'</b></div></div>';
 h+='<div class=sec><h3>تسجيل تحصيل</h3><form onsubmit="return addPay(this)" class=inl><select name=cid required><option value="">— العميل —</option>'+s.customers.map(c=>'<option value="'+c.id+'" '+(c.id===openPay?'selected':'')+'>'+esc(c.name)+' ('+num(ledger(s,c.id).balance)+')</option>').join('')+'</select><input name=amount type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=date type=date value="'+(m===t.slice(0,7)?t:m+'-01')+'"><select name=method>'+payOpts()+'</select><input name=note placeholder="ملاحظة (اختياري)"><button class=add>＋ سجل</button></form></div>';
 h+='<div class=sec><h3>العملاء والرصيد <small id=ccnt class=hint></small></h3><div class=sfbar><input placeholder="بحث بالعميل" value="'+esc(collQ)+'" oninput="collQ=this.value;collRender()"></div>'+locBar(collGov,collArea,'setCollGov','setCollArea')+'<div id=cl></div></div>';
 h+='<div class=sec><h3>تحصيلات '+mname(m)+'</h3>'+(pays.length?pays.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(p=>'<div class=row><span class=g>'+esc((cust(s,p.customer_id)||{name:'؟'}).name)+'<br><small>'+fdate(p.date)+' · '+esc(payName(p.method))+(p.note?' · '+esc(p.note):'')+'</small></span><b>'+num(p.amount)+'</b><button class=x onclick="delPay('+p.id+')">✕</button></div>').join(''):'<p class=hint>لسه مفيش تحصيلات مسجلة الشهر ده.</p>')+'</div>';
 openPay=null;return h}

function collRender(){const rows=window._collRows||[],q=collQ.trim().toLowerCase();
 const f=rows.filter(r=>(!collGov||r.c.gov===collGov)&&(!collArea||r.c.area===collArea)&&(!q||(r.c.name+' '+(r.c.gov||'')+' '+(r.c.area||'')).toLowerCase().includes(q)));
 const el=document.getElementById('cl'),cc=document.getElementById('ccnt');if(!el)return;
 el.innerHTML=f.length?f.map(r=>'<div class=row onclick="go(\'cust-'+r.c.id+'\')"><span class=g><b>'+esc(r.c.name)+'</b><br><small>'+esc(locTxt(r.c))+(locTxt(r.c)?' · ':'')+'اتحصّل الشهر: '+num(r.cm)+(r.c.collectDay?' · يوم '+r.c.collectDay:'')+'</small></span><b class="'+(r.L.balance>0?'over':'')+'">'+num(r.L.balance)+'</b></div>').join(''):'<p class=hint>مفيش أرصدة.</p>';
 if(cc)cc.textContent='· '+f.length+(f.length!==rows.length?' من '+rows.length:'')+' عميل · المتبقي '+num(r2(f.reduce((x,r)=>x+Math.max(0,r.L.balance),0)))+' · اتحصّل '+num(r2(f.reduce((x,r)=>x+r.cm,0)))}
window.setCollGov=v=>{collGov=v;collArea='';render()};
window.setCollArea=v=>{collArea=v;render()};
window.shiftM=d=>{let y=+collMonth.slice(0,4),m=+collMonth.slice(5,7)+d;if(m<1){m=12;y--}if(m>12){m=1;y++}collMonth=y+'-'+String(m).padStart(2,'0');render()};
window.addPay=f=>{const s=store(),d=new FormData(f);s.payments.push({id:nid(s,'payments'),customer_id:+d.get('cid'),amount:r2(d.get('amount')),date:d.get('date')||TODAY(),method:String(d.get('method')||'cash'),note:String(d.get('note')||'').trim()});save(s);collMonth=String(d.get('date')||TODAY()).slice(0,7);render();return false};
window.delPay=id=>{if(!confirm('تحذف التحصيل ده؟'))return;const s=store();s.payments=s.payments.filter(p=>p.id!==id);save(s);render()};

/* ===== الإعدادات ===== */
let setTab='co';
window.setSTab=t=>{setTab=t;render()};
function VSettings(){const s=store(),c=s.cfg;
 const f=(k,l,t)=>'<label class=fl>'+l+'<input '+(t?'type='+t:'')+' value="'+esc(c[k])+'" onchange="setCfg(\''+k+'\',this.value)"></label>';
  let A='<div class=sec><h3>بيانات الشركة (بتظهر على الفاتورة)</h3>'+f('company_ar','اسم الشركة (عربي)')+f('company_en','الاسم بالإنجليزي')+f('cr','السجل التجاري')+f('tax','البطاقة الضريبية')+f('address','العنوان (اختياري)')+f('phone','التليفون (اختياري)')+f('rep','اسمك كمندوب (يظهر في خانة المندوب)')+'<p class=hint>السجل التجاري والبطاقة الضريبية لسه مش معروفين — اكتبهم هنا وهتلاقيهم مطبوعين على الفاتورة. سيبهم فاضيين لحد ما تعرفهم.</p></div>'
 +'<div class=sec><h3>الفواتير والهدف</h3>'+f('invno','رقم الفاتورة الجاية','number')+f('target','هدف التحصيل الشهري (جنيه)','number')+f('base','الخصم الأساسي الافتراضي %','number')+f('cash','نقدي الافتراضي %','number')+f('bonus','بونص الافتراضي %','number')+'<p class=hint>الخصومات دي بتتحط تلقائي في كل سطر وتقدر تغيرها في الفاتورة نفسها.</p></div>'
 +'<div class=sec><h3>نسخة احتياطية</h3><p class=hint>تنزّل كل بياناتك (عملاء، فواتير، تحصيلات، مديونيات) في ملف إكسل تحتفظ بيه.</p><button class="add sm" onclick="exportXlsx()">🗎 نزّل نسخة إكسل</button><p class=hint>آخر نسخة احتياطية على الجهاز ده: <b>'+((localStorage.getItem(KEY+'.lastbk')||'')?fdate(localStorage.getItem(KEY+'.lastbk')):'مفيش')+'</b></p></div><div class=sec><h3>الأصناف والأسعار</h3>'+(function(){const np=s.products.filter(p=>p.active&&!(+p.price>0));return np.length?'<div class=warnbox>⚠ <b>'+np.length+' صنف سعرهم لسه صفر:</b> '+np.map(p=>esc(p.name)).join(' · ')+'<br>اكتب سعر كل صنف في خانته تحت. طول ما السعر صفر الفاتورة هتطلع بفلوس غلط.</div>':''})()+'<p class=hint>السعر 0 معناه لسه ما اتحددش. اكتب سعر الجمهور بتاع كل صنف. اكتب في «المخزون» عدد العلب المتوفرة دلوقتي، وبعدها بينقص مع كل فاتورة ويزيد مع المرتجع. «الحد الأدنى» بيطلّعلك تنبيه لما المخزون يقل، و«تشغيلة/انتهاء افتراضي» بيتحطوا في الفاتورة وتقدر تغيرهم للسطر.</p>'
 +s.products.map(p=>'<div class="prow"><input value="'+esc(p.name)+'" onchange="setProd('+p.id+',\'name\',this.value)" style="flex:3 1 180px"><label class=fl style="flex:1 1 90px">السعر<input class="'+(+p.price>0?'':'need')+'" type=number step=0.01 min=0 value="'+esc(p.price)+'" onchange="setProd('+p.id+',\'price\',+this.value)"></label><label class=fl style="flex:1 1 90px">المخزون (علب)<input type=number step=1 value="'+(tracked(p)?esc(p.stock):'')+'" placeholder="—" onchange="setStock('+p.id+',this.value)"></label><label class=fl style="flex:1 1 90px">تشغيلة افتراضية<input value="'+esc(p.batch||'')+'" onchange="setProd('+p.id+',\'batch\',this.value)"></label><label class=fl style="flex:1 1 90px">انتهاء افتراضي<input value="'+esc(dspM(p.expiry))+'" placeholder="MM/YYYY" inputmode="numeric" maxlength=7 onchange="var v=normM(this.value);this.value=dspM(v);setProd('+p.id+',\'expiry\',v)"></label><label class=fl style="flex:1 1 90px">حد أدنى<input type=number step=1 min=0 value="'+esc(p.min||'')+'" placeholder="—" onchange="setProd('+p.id+',\'min\',+this.value)"></label><label class=chk><input type=checkbox '+(p.active?'checked':'')+' onchange="setProd('+p.id+',\'active\',this.checked)"> شغال</label><button class=x onclick="delProd('+p.id+')">✕</button></div>').join('')
 +'<button class="add sm" onclick="addProd()">＋ صنف جديد</button></div>'
 ;
 let B='<div class=sec><h3>المحافظات والمراكز</h3><p class=hint>في بيانات العميل تختار المحافظة الأول وبعدها المركز. تقدر تضيف مراكز جديدة هنا أو من شاشة العميل.</p>'
 +s.govs.map((g,gi)=>'<div class=gblock><div class=gt><b>'+esc(g.name)+'</b><small class=hint>'+g.centers.length+' مركز · '+s.customers.filter(c=>c.gov===g.name).length+' عميل</small><button class=x onclick="delGov('+gi+')">✕</button></div>'
   +g.centers.map((a,ci)=>'<div class=prow><span style="flex:1">'+esc(a)+'</span><small class=hint>'+s.customers.filter(c=>c.gov===g.name&&c.area===a).length+' عميل</small><button class=x onclick="delCenter('+gi+','+ci+')">✕</button></div>').join('')
   +'<form onsubmit="return addCenterForm(this)" class=inl><input type=hidden name=gi value="'+gi+'"><input name=c placeholder="مركز جديد في '+esc(g.name)+'" required><button class="add sm">＋ ضيف</button></form></div>').join('')
 +'<form onsubmit="return addGovForm(this)" class=inl><input name=g placeholder="محافظة جديدة" required><button class="add sm">＋ محافظة</button></form></div>'
 ;
 let C='<div class=sec><h3>نسخة احتياطية</h3><button class="add sm" onclick="exportJ()">⬇ تنزيل نسخة</button> <label class="add sm grey filebtn">⬆ استرجاع<input type=file accept=".json" hidden onchange="importJ(this)"></label></div>'
 ;
 const tabs=[['co','بيانات الشركة'],['loc','المحافظات والمراكز'],['look','المظهر'],['acc','الحساب']];
 let h='<div class=wlcm>⚙ الإعدادات</div><div class="bar2 noprint" style="flex-wrap:wrap;gap:6px">'+tabs.map(t=>'<button class="add sm '+(setTab===t[0]?'':'grey')+'" onclick="setSTab(\''+t[0]+'\')">'+t[1]+'</button>').join('')+'</div>';
 if(setTab==='co')h+=A+C;
 else if(setTab==='loc')h+=B;
 else if(setTab==='look')h+=lookTab();
 else h+=accTab()+(window.cloudPanel?cloudPanel():'');;
 return h}
window.setCfg=(k,v)=>{const s=store();s.cfg[k]=(k==='invno'||k==='target'||k==='base'||k==='cash'||k==='bonus')?+v||0:v.trim();save(s)};
window.setStock=(id,v)=>{const s=store(),p=prod(s,id);if(p){if(v===''){delete p.stock}else p.stock=+v;save(s)}};
window.setProd=(id,k,v)=>{const s=store(),p=prod(s,id);if(p){p[k]=v;save(s)}};
window.addProd=()=>{const s=store();s.products.push({id:nid(s,'products'),name:'صنف جديد',pack:'',price:0,active:true});save(s);render()};
window.delProd=id=>{const s=store();if(s.invoices.some(v=>v.lines.some(l=>l.pid===id))){alert('الصنف ده مستخدم في فواتير. بدل ما تمسحه، شيل علامة «شغال».');return}if(!confirm('تمسح الصنف؟'))return;s.products=s.products.filter(p=>p.id!==id);save(s);render()};
window.addCenterForm=f=>{const s=store(),d=new FormData(f),gi=+d.get('gi'),c=String(d.get('c')||'').trim();if(s.govs[gi]&&c&&s.govs[gi].centers.indexOf(c)<0){s.govs[gi].centers.push(c);save(s)}render();return false};
window.delCenter=(gi,ci)=>{const s=store(),g=s.govs[gi];if(!g)return;const c=g.centers[ci];if(s.customers.some(x=>x.gov===g.name&&x.area===c)){alert('فيه عملاء في المركز ده. غيّر مركزهم الأول.');return}s.govs[gi].centers.splice(ci,1);save(s);render()};
window.addGovForm=f=>{const s=store(),g=String(new FormData(f).get('g')||'').trim();if(g&&!s.govs.some(x=>x.name===g)){s.govs.push({name:g,centers:[]});save(s)}render();return false};
window.delGov=gi=>{const s=store(),g=s.govs[gi];if(!g)return;if(s.customers.some(x=>x.gov===g.name)){alert('فيه عملاء في المحافظة دي. غيّر محافظتهم الأول.');return}s.govs.splice(gi,1);save(s);render()};
window.exportJ=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([localStorage.getItem(KEY)],{type:'application/json'}));a.download='CURE-backup-'+TODAY()+'.json';a.click()};
window.importJ=inp=>{const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(!o.cfg||!o.invoices)throw 0;if(!confirm('هيتبدل كل البيانات الحالية بالنسخة دي. متأكد؟'))return;localStorage.setItem(KEY,JSON.stringify(o));localStorage.setItem('cure.v1.mt',String(Date.now()));localStorage.setItem('cure.v1.dirty','1');if(window.cloudPush)cloudPush();render()}catch(e){alert('الملف مش نسخة صحيحة')}};r.readAsText(f)};

/* لو مفيش سحابة (فتح محلي) اعرض مباشرة */