/* ===== خصم العميل ===== */
const discAmt=(dc,gross)=>{const v=+((dc||{}).v)||0;if(!v||!(gross>0))return 0;return r2((dc||{}).t==='amt'?Math.min(v,gross):gross*v/100)};
function invTotalDc(lines,dc){const g=invTotal(lines);return r2(g-discAmt(dc,g))}
const dcTxt=dc=>{const v=+((dc||{}).v)||0;return v?((dc||{}).t==='amt'?num(v)+' جنيه':num(v)+'%'):''};
function discBox(s,d){const c=cust(s,d.customer_id),dc=d.dc||{t:'pct',v:0};
 return '<div class=sec><h3>خصم العميل</h3><div class=inl><label class=fl>النوع<select onchange="setDC(\'t\',this.value)"><option value=pct '+(dc.t!=='amt'?'selected':'')+'>نسبة %</option><option value=amt '+(dc.t==='amt'?'selected':'')+'>مبلغ (جنيه)</option></select></label><label class=fl>القيمة<input type=number step=0.01 min=0 value="'+esc(dc.v===''||dc.v==null?'':dc.v)+'" oninput="setDC(\'v\',this.value)"></label></div><p class=hint>قيمة الخصم: <b id=ddis>'+num(discAmt(dc,invTotal(d.lines)))+'</b> جنيه'+(c&&+c.discVal?' · ده الخصم الافتراضي للعميل — تقدر تغيّره للفاتورة دي بس':'')+'</p></div>'}
window.setDC=(k,v)=>{draft.dc=draft.dc||{t:'pct',v:0};draft.dc[k]=(k==='v')?(v===''?'':+v):v;refreshCalc()};

/* ===== أعمار الديون ===== */
let agingGov='',agingArea='';
window.setAgingGov=v=>{agingGov=v;agingArea='';render()};
window.setAgingArea=v=>{agingArea=v;render()};
const ageDays=d=>{if(!d)return 9999;const t0=new Date(TODAY()+'T00:00:00'),x=new Date(String(d).slice(0,10)+'T00:00:00');const n=Math.round((t0-x)/86400000);return n>0?n:0};
const ageBucket=n=>n<=30?'b1':n<=60?'b2':n<=90?'b3':'b4';
const AGEB=[['b1','٠–٣٠ يوم'],['b2','٣١–٦٠ يوم'],['b3','٦١–٩٠ يوم'],['b4','أكتر من ٩٠']];
function agingFor(s,cid){const L=ledger(s,cid),items=[];
 if(L.opening>0)items.push({date:'',label:'رصيد افتتاحي',no:'',amt:r2(L.opening)});
 L.invs.forEach(v=>{const rv=r2((s.returns||[]).filter(r=>r.invoice_id===v.id).reduce((t,r)=>t+(+r.value||0),0));const amt=r2(v.total-rv);if(amt>0)items.push({date:v.date,label:'فاتورة',no:v.no,amt:amt})});
 let credit=r2(L.paid);const out={b1:0,b2:0,b3:0,b4:0,total:0,items:[],oldest:null,balance:r2(L.balance)};
 items.forEach(it=>{const pay=credit>0?Math.min(credit,it.amt):0;credit=r2(credit-pay);const left=r2(it.amt-pay);if(!(left>0))return;
  const days=ageDays(it.date),b=ageBucket(days);out[b]=r2(out[b]+left);out.total=r2(out.total+left);
  const rec={date:it.date,label:it.label,no:it.no,left:left,days:days,b:b};out.items.push(rec);
  if(!out.oldest||!rec.date||(out.oldest.date&&rec.date<out.oldest.date))out.oldest=rec});
 return out}
function printHead(s,title){return '<table class=ph><tr><td class=a>'+(typeof GWORD!=='undefined'?'<img class=lw src="'+GWORD+'" alt="">':'')+'<b>'+esc(s.cfg.company_ar)+'</b><small>'+esc(s.cfg.company_en)+'</small>'+(s.cfg.address?'<small>'+esc(s.cfg.address)+(s.cfg.phone?' · '+esc(s.cfg.phone):'')+'</small>':'')+'</td><td class=b>'+title+'</td><td class=c>'+(s.cfg.cr?'<b>س.ت: <bdi dir=ltr>'+esc(s.cfg.cr)+'</bdi></b>':'')+(s.cfg.tax?'<b>ب.ض: <bdi dir=ltr>'+esc(s.cfg.tax)+'</bdi></b>':'')+'</td></tr></table>'}
function agingRows(s){return s.customers.map(c=>({c:c,A:agingFor(s,c.id)})).filter(x=>x.A.total>0).filter(x=>!agingGov||x.c.gov===agingGov).filter(x=>!agingArea||x.c.area===agingArea).sort((a,b)=>b.A.total-a.A.total)}
function VAging(){const s=store(),rows=agingRows(s);
 const T={b1:0,b2:0,b3:0,b4:0,total:0};rows.forEach(r=>{['b1','b2','b3','b4','total'].forEach(k=>T[k]=r2(T[k]+r.A[k]))});
 const cell=(l,v)=>'<div style="text-align:center"><small class="hint">'+l+'</small><br><b>'+(v?num(v):'—')+'</b></div>';
 const grid=a=>'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px">'+AGEB.map(b=>cell(b[1],a[b[0]])).join('')+'</div>';
 const tw='<table class=pt><thead><tr><th>العميل</th><th>المحافظة</th>'+AGEB.map(b=>'<th>'+b[1]+'</th>').join('')+'<th>الإجمالي</th></tr></thead><tbody>'
  +rows.map(r=>'<tr><td class=nm><b>'+esc(r.c.name)+'</b>'+(r.A.oldest?'<br><small>أقدم فاتورة: '+(r.A.oldest.date?fdate(r.A.oldest.date):'رصيد افتتاحي')+' · '+r.A.oldest.days+' يوم</small>':'')+'</td><td>'+esc(r.c.gov||'')+'</td>'+AGEB.map(b=>'<td>'+(r.A[b[0]]?num(r.A[b[0]]):'—')+'</td>').join('')+'<td><b>'+num(r.A.total)+'</b></td></tr>').join('')
  +'</tbody><tfoot><tr><th>الإجمالي</th><th></th>'+AGEB.map(b=>'<th>'+num(T[b[0]])+'</th>').join('')+'<th>'+num(T.total)+'</th></tr></tfoot></table>';
 let h='<div class=wlcm>⏳ أعمار الديون <small>· المديونية موزّعة على عمر كل فاتورة</small></div>'
 +'<div class=cards><div class=card><small>إجمالي المديونيات</small><b class=over>'+num(T.total)+'</b></div><div class=card><small>عدد العملاء المدينين</small><b>'+rows.length+'</b></div></div>'
 +locBar(agingGov,agingArea,'setAgingGov','setAgingArea')
 +'<div class="bar2 noprint"><button class=add sm onclick="printAs(\'portrait\')">🖨 طباعة / PDF</button> <button class="add sm grey" onclick="exportAgingXlsx()">🗎 إكسل</button></div>'
 +'<div class="sec noprint">'+(rows.length?rows.map(r=>'<div class=dcard><div class=row onclick="go(\'cust-'+r.c.id+'\')"><span class=g><b>'+esc(r.c.name)+'</b> <small>'+esc(r.c.gov||'')+(r.A.oldest?' · أقدم فاتورة '+r.A.oldest.days+' يوم':'')+'</small></span><b class=over>'+num(r.A.total)+'</b></div>'+grid(r.A)+'</div>').join(''):'<p class=hint>مفيش مديونيات 👍</p>')
 +'<div style="border-top:2px solid #2d3198;margin-top:10px;padding-top:8px;display:flex;justify-content:space-between"><b>الإجمالي</b><b>'+num(T.total)+'</b></div>'+grid(T)+'</div>'
 +'<div class="sec printonly pinvw"><div class=pinv>'+printHead(s,'أعمار الديون')+tw+'</div></div>'
 +'<style>@media screen{.printonly{display:none}}</style>'
 +'<p class=hint>التقسيم بيتحسب على تاريخ كل فاتورة لسه عليها فلوس، والتحصيلات بتتخصم من الأقدم الأول. العميل اللي عليه رصيد افتتاحي قديم بيتحسب في «أكتر من ٩٠». مجموع الفترات = رصيد العميل.</p>';
 return h}

/* ===== تذكير واتساب ===== */
function waBody(s,c,tone){const A=agingFor(s,c.id),od=A.oldest,bal=r2(A.total);
 const oi=od?('أقدم فاتورة مستحقة: '+(od.no?('#'+od.no+' '):'')+(od.date?fdate(od.date):'رصيد افتتاحي')+' · متأخرة '+od.days+' يوم'):'';
 if(tone==='final')return 'السيد/ '+c.name+'،\nتحية طيبة،\nمطلوب سداد المبلغ المستحق لشركة '+s.cfg.company_ar+': '+num(bal)+' جنيه.\n'+oi+'\nبرجاء السداد في أقرب وقت.\nشكراً لتعاملكم.';
 return 'أهلاً '+c.name+'،\nتذكير ودّي من '+s.cfg.company_ar+':\nالمبلغ المستحق: '+num(bal)+' جنيه.\n'+oi+'\nشكراً لتعاملكم.'}
window.waPick=cid=>{const s=store(),c=cust(s,cid);if(!c)return;
 if(!String(c.phone||'').trim()){alert('مفيش رقم موبايل مسجل للعميل ده. ضيفه من بيانات العميل.');return}
 const A=agingFor(s,cid);if(!(A.total>0)){alert('العميل ده ملوش مديونية.');return}
 const o=document.getElementById('wamod');if(o)o.remove();
 const d=document.createElement('div');d.id='wamod';d.style.cssText='position:fixed;inset:0;background:#0006;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
 d.innerHTML='<div style="background:#fff;border-radius:14px;padding:16px;max-width:420px;width:100%;text-align:center"><h3 style="margin:0 0 6px">تذكير واتساب</h3><p class=hint style="margin:0 0 12px">'+esc(c.name)+' · مستحق <b>'+num(A.total)+'</b> جنيه</p><button class=add style="width:100%;margin-bottom:8px" onclick="waRemind('+cid+',\'soft\')">تذكير ودّي</button><button class=add style="width:100%;margin-bottom:8px" onclick="waRemind('+cid+',\'final\')">تذكير نهائي</button><button class="add grey" style="width:100%" onclick="document.getElementById(\'wamod\').remove()">إلغاء</button></div>';
 document.body.appendChild(d)};
window.waRemind=(cid,tone)=>{const s=store(),c=cust(s,cid);if(!c)return;const m=waBody(s,c,tone);const el=document.getElementById('wamod');if(el)el.remove();window.open('https://wa.me/'+waPhone(c.phone)+'?text='+encodeURIComponent(m),'_blank')};

/* ===== كشف الحساب: واتساب + مشاركة ===== */
function stmtText(s,c,L){const A=agingFor(s,c.id),od=A.oldest;
 const oi=od?('أقدم فاتورة مستحقة: '+(od.no?('#'+od.no+' '):'')+(od.date?fdate(od.date):'رصيد افتتاحي')+' · متأخرة '+od.days+' يوم'):'';
 return ['كشف حساب — '+s.cfg.company_ar,'العميل: '+c.name+(locTxt(c)?' ('+locTxt(c)+')':''),'التاريخ: '+fdate(TODAY()),'عدد الفواتير: '+L.invs.length,'إجمالي الفواتير: '+num(L.inv)+(L.opening?' + رصيد سابق '+num(L.opening):''),'المدفوع: '+num(L.paid),'المستحق: '+num(L.balance),oi].filter(Boolean).join('\n')}
window.waStmt=id=>{const s=store(),c=cust(s,id);if(!c)return;
 if(!String(c.phone||'').trim()){alert('مفيش رقم موبايل مسجل للعميل ده. ضيفه من بيانات العميل.');return}
 window.open('https://wa.me/'+waPhone(c.phone)+'?text='+encodeURIComponent(stmtText(s,c,ledger(s,id))),'_blank')};
window.shareStmt=async id=>{const s=store(),c=cust(s,id);if(!c)return;const m=stmtText(s,c,ledger(s,id));
 try{if(navigator.share){await navigator.share({title:'كشف حساب — '+c.name,text:m});return}}catch(e){}
 try{await navigator.clipboard.writeText(m);alert('اتنسخ الكشف — تقدر تلصقه في أي مكان.')}catch(e){alert('المشاركة مش متاحة على الجهاز ده. اضغط «طباعة / PDF» واختار «حفظ كـ PDF».')}};

/* ===== تنبيهات المخزون والصلاحية ===== */
function alertsData(s){const low=[],exp=[],t0=new Date(TODAY()+'T00:00:00');
 s.products.forEach(p=>{if(typeof tracked==='function'&&tracked(p)&&+p.min>0&&(+p.stock||0)<=+p.min)low.push({p:p,qty:+p.stock||0});
  const e=String(p.expiry||'');if(/^\d{4}-\d{2}$/.test(e)){const d=Math.round((new Date(e+'-01T00:00:00')-t0)/86400000);if(d<=90)exp.push({p:p,d:d})}});
 low.sort((a,b)=>a.qty-b.qty);exp.sort((a,b)=>a.d-b.d);return{low:low,exp:exp}}
function alertsBox(s){const A=alertsData(s);if(!A.low.length&&!A.exp.length)return '';
 return '<div class=sec><h3>⚠ تنبيهات</h3>'
 +(A.low.length?'<div class=over>مخزون قليل</div>'+A.low.map(x=>'<div class=row onclick="go(\'settings\')"><span class=g><b>'+esc(x.p.name)+'</b> <small>الحد الأدنى '+num(x.p.min)+'</small></span><b class=over>'+num(x.qty)+' علبة</b></div>').join(''):'')
 +(A.exp.length?'<div class=over>قرب انتهاء الصلاحية</div>'+A.exp.map(x=>'<div class=row onclick="go(\'settings\')"><span class=g><b>'+esc(x.p.name)+'</b> <small>'+fexp(x.p.expiry)+'</small></span><b class=over>'+(x.d<0?'منتهي':'باقي '+x.d+' يوم')+'</b></div>').join(''):'')
 +'</div>'}

/* لو مفيش سحابة (فتح محلي) اعرض مباشرة */
if(location.protocol==='file:'||location.search.includes('local'))window.addEventListener('DOMContentLoaded',()=>render());


/* ===== مطلوب تحصيله ===== */
function paidThisMonth(L,mk){return L.pays.some(p=>mkey(p.date)===mk&&p.amount>0)||L.invs.some(v=>mkey(v.date)===mk&&(+v.paid||0)>0)}
function dueData(s){const d=new Date(),day=d.getDate(),dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),mk=TODAY().slice(0,7);
 const R={today:[],late:[],week:[],nodays:0};
 s.customers.forEach(c=>{const L=ledger(s,c.id);if(L.balance<=0)return;const cd=+c.collectDay||0;if(!cd){R.nodays++;return}
  const paid=paidThisMonth(L,mk),x={c,L,cd,paid};
  if(cd===day)R.today.push(x);
  else if(cd<day){if(!paid)R.late.push(x);const diff=dim-day+cd;if(diff<=7)R.week.push(x)}
  else if(cd-day<=7)R.week.push(x)});
 return R}
function dueGroup(list){if(!list.length)return '<p class=hint>مفيش حد.</p>';
 const G={};list.forEach(x=>{const g=x.c.gov||'بدون محافظة',a=x.c.area||'بدون مركز';((G[g]=G[g]||{})[a]=G[g][a]||[]).push(x)});
 return Object.keys(G).map(g=>Object.keys(G[g]).map(a=>{const arr=G[g][a].sort((p,q)=>q.L.balance-p.L.balance),t=r2(arr.reduce((z,x)=>z+x.L.balance,0));
  return '<div class=ghead><span>'+esc(g)+' · '+esc(a)+' <small>· '+arr.length+' عميل</small></span><b>'+num(t)+'</b></div>'
  +arr.map(x=>'<div class=dcard><div class=row onclick="go(\'cust-'+x.c.id+'\')"><span class=g><b>'+esc(x.c.name)+'</b><br><small>'+(x.c.address?'🏠 '+esc(x.c.address)+' · ':'')+'يوم '+x.cd+(x.paid?' · ✔ اتحصّل منه الشهر ده':'')+'</small></span>'+(x.c.phone?'<a class="add sm noprint" href="tel:'+esc(x.c.phone)+'" onclick="event.stopPropagation()">☎</a>':'')+'<b class=over>'+num(x.L.balance)+'</b></div></div>').join('')}).join('')).join('')}
function VDue(){const s=store(),R=dueData(s),sum=a=>r2(a.reduce((z,x)=>z+x.L.balance,0));
 return '<div class=wlcm>🗓 مطلوب تحصيله</div><div class=cards><div class=card><small>النهاردة</small><b>'+R.today.length+' عميل</b><small>'+num(sum(R.today))+' ج</small></div><div class=card><small>الأسبوع ده</small><b>'+R.week.length+' عميل</b><small>'+num(sum(R.week))+' ج</small></div><div class=card><small>متأخر</small><b class=over>'+R.late.length+' عميل</b><small>'+num(sum(R.late))+' ج</small></div></div>'
 +'<div class="bar2 noprint"><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة</button></div>'
 +'<div class=sec><h3>🟢 النهاردة (يوم '+new Date().getDate()+')</h3>'+dueGroup(R.today)+'</div>'
 +'<div class=sec><h3>● متأخر: عدّى يوم تحصيله ومحصّلش منه الشهر ده</h3>'+dueGroup(R.late)+'</div>'
 +'<div class=sec><h3>🗓 الأيام الـ7 الجاية</h3>'+dueGroup(R.week)+'</div>'
 +(R.nodays?'<p class=hint>فيه '+R.nodays+' عميل عليهم فلوس ومالهمش يوم تحصيل متحدد، حدد اليوم من بيانات العميل علشان يظهروا هنا.</p>':'')}

/* ===== التقرير الشهري ===== */
let repMonth=TODAY().slice(0,7);
window.shiftRep=d=>{let y=+repMonth.slice(0,4),m=+repMonth.slice(5,7)+d;if(m<1){m=12;y--}if(m>12){m=1;y++}repMonth=y+'-'+String(m).padStart(2,'0');render()};
/* ===== تقارير إضافية: مبيعات الأصناف + الصلاحية ===== */
let repTab='month',expLim=90;
window.setRepTab=t=>{repTab=t;render()};
window.setExpLim=n=>{expLim=+n||90;render()};
function repBar(){const T=[['month','التقرير الشهري'],['prod','مبيعات الأصناف'],['exp','الصلاحية'],['stmt','بيان الشهر']];
 return '<div class="bar2 noprint" style="flex-wrap:wrap;gap:6px;margin-bottom:6px">'+T.map(t=>'<button class="add sm '+(repTab===t[0]?'':'grey')+'" onclick="setRepTab(\''+t[0]+'\')">'+t[1]+'</button>').join('')+'</div>'}
function repLogo(){return (typeof GLOGO!=='undefined'&&GLOGO)?GLOGO:'logo.svg'}
function dlXlsx(bytes,name){if(window.BHPBridge&&BHPBridge.saveFile){let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));BHPBridge.saveFile(name,btoa(bin));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
function prodRows(s,m){const M={};
 s.invoices.filter(v=>mkey(v.date)===m).forEach(v=>{const rets=(s.returns||[]).filter(r=>r.invoice_id===v.id);
  const base=(+v.total>0)?+v.total:invTotal(v.lines);
  const netRet=r2(rets.filter(r=>mkey(r.date)===m).reduce((t,r)=>t+(+r.value||0),0)),netV=r2(base-netRet);
  const keep=[];let sw=0;
  v.lines.forEach((l,i)=>{const rq=rets.reduce((t,r)=>t+((r.lines.find(x=>x.i===i)||{}).qty||0),0);const q=r2((+l.qty||0)-rq);if(!(q>0))return;
   const w=r2(q*lineAfter(l));sw=r2(sw+w);keep.push({i:i,q:q,w:w})});
  if(!(sw>0))return;
  let acc=0;
  keep.forEach((x,k)=>{const l=v.lines[x.i];const val=(k===keep.length-1)?r2(netV-acc):r2(netV*x.w/sw);acc=r2(acc+val);
   const key=String(l.pid||l.name||'?');const o=M[key]=M[key]||{name:l.name||(prod(s,l.pid)||{}).name||'—',q:0,val:0,inv:0};
   o.q=r2(o.q+x.q);o.val=r2(o.val+val);o.inv++})});
 return Object.values(M).sort((a,b)=>b.val-a.val)}
function repProdHtml(s,m){const c=s.cfg,rows=prodRows(s,m);
 const T={q:r2(rows.reduce((t,r)=>t+r.q,0)),val:r2(rows.reduce((t,r)=>t+r.val,0))};
 const body=rows.length?rows.map((r,i)=>'<tr'+(i%2?' class=alt':'')+'><td class=nm>'+esc(r.name)+'</td><td>'+num(r.q)+'</td><td class=n>'+num(r.val)+'</td></tr>').join(''):'<tr><td colspan=3 class=hint>مفيش مبيعات في الشهر ده</td></tr>';
 return '<div class="noprint"><div class=wlcm>📦 مبيعات الأصناف <small>· '+mname(m)+'</small></div>'
 +'<div class=sfbar><button class="add sm" onclick="shiftRep(-1)">›</button><b style="flex:1;text-align:center">'+mname(m)+'</b><button class="add sm" onclick="shiftRep(1)">‹</button></div>'
 +'<div class=bar2><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة / PDF</button> <button class="add sm" onclick="exportRepXlsx()">🗎 إكسل</button></div></div>'
 +'<div class=rep><div class=rhead><img class=lw src="'+repLogo()+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small><h2>مبيعات الأصناف — '+mname(m)+'</h2></div>'
 +'<table class=rt><tr><th>الصنف</th><th>الكمية (علب)</th><th>القيمة (ج)</th></tr>'+body+'<tr><th>الإجمالي</th><th>'+num(T.q)+'</th><th class=n>'+num(T.val)+'</th></tr></table>'
 +'<p class=hint>الكميات بعد خصم المرتجعات، والقيمة بعد خصم السطر وخصم العميل. تاريخ الطباعة: '+fdate(TODAY())+'</p></div>'}
function expRows(s,lim){const t0=new Date(TODAY()+'T00:00:00'),out=[];
 s.invoices.forEach(v=>{const rets=(s.returns||[]).filter(r=>r.invoice_id===v.id),cu=cust(s,v.customer_id)||{};
  v.lines.forEach((l,i)=>{const e=String(l.expiry||'');if(!/^\d{4}-\d{2}$/.test(e))return;
   const rq=rets.reduce((t,r)=>t+((r.lines.find(x=>x.i===i)||{}).qty||0),0);const q=(+l.qty||0)-rq;if(!(q>0))return;
   const end=new Date(e+'-01T00:00:00');end.setMonth(end.getMonth()+1);end.setDate(0);
   const d=Math.round((end-t0)/86400000);if(d>lim)return;
   out.push({cu:cu,name:l.name||(prod(s,l.pid)||{}).name||'—',batch:l.batch||'',exp:e,q:q,d:d,no:v.no})})});
 return out.sort((a,b)=>a.d-b.d)}
function repExpHtml(s){const c=s.cfg,rows=expRows(s,expLim),lbl=expLim>=365?'سنة':expLim+' يوم';
 const body=rows.length?rows.map((r,i)=>'<tr'+(i%2?' class=alt':'')+'><td class=nm>'+esc(r.cu.name||'')+'</td><td class=nm>'+esc(r.name)+'</td><td>'+esc(r.batch||'—')+'</td><td>'+esc(fexp(r.exp))+'</td><td>'+num(r.q)+'</td><td class="n '+(r.d<0?'over':'')+'">'+(r.d<0?'منتهي':'باقي '+r.d)+'</td></tr>').join(''):'<tr><td colspan=6 class=hint>مفيش أصناف صلاحيتها قربت 👍</td></tr>';
 return '<div class="noprint"><div class=wlcm>⏱ الصلاحية <small>· أصناف في السوق صلاحيتها قربت</small></div>'
 +'<div class="bar2" style="flex-wrap:wrap;gap:6px">'+[[30,'٣٠ يوم'],[60,'٦٠ يوم'],[90,'٩٠ يوم'],[365,'سنة']].map(x=>'<button class="add sm '+(expLim===x[0]?'':'grey')+'" onclick="setExpLim('+x[0]+')">'+x[1]+'</button>').join('')+'</div>'
 +'<div class=bar2><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة / PDF</button> <button class="add sm" onclick="exportExpXlsx()">🗎 إكسل</button></div></div>'
 +'<div class=rep><div class=rhead><img class=lw src="'+repLogo()+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small><h2>أصناف صلاحيتها قربت (خلال '+lbl+')</h2></div>'
 +'<table class=rt><tr><th>العميل</th><th>الصنف</th><th>التشغيلة</th><th>الصلاحية</th><th>الكمية</th><th>الباقي</th></tr>'+body+'</table>'
 +'<p class=hint>محسوبة من بنود الفواتير اللي لسه مع العملاء (بعد خصم المرتجعات). الصلاحية آخر الشهر المكتوب. تاريخ الطباعة: '+fdate(TODAY())+'</p></div>'}
window.exportRepXlsx=()=>{try{const s=store(),m=repMonth,rows=prodRows(s,m),R=[['الصنف','الكمية (علب)','القيمة']];
 rows.forEach(r=>R.push([r.name,r.q,r.val]));R.push(['الإجمالي',r2(rows.reduce((t,r)=>t+r.q,0)),r2(rows.reduce((t,r)=>t+r.val,0))]);
 dlXlsx(buildXlsx([{name:'مبيعات الأصناف',rows:R}]),'SALES-'+m+'.xlsx')}catch(e){alert('حصلت مشكلة في التصدير: '+e.message)}};
window.exportExpXlsx=()=>{try{const s=store(),rows=expRows(s,expLim),R=[['العميل','الصنف','التشغيلة','الصلاحية','الكمية','الباقي (يوم)']];
 rows.forEach(r=>R.push([r.cu.name||'',r.name,r.batch,fexp(r.exp),r.q,r.d]));
 dlXlsx(buildXlsx([{name:'الصلاحية',rows:R}]),'EXPIRY-'+TODAY()+'.xlsx')}catch(e){alert('حصلت مشكلة في التصدير: '+e.message)}};
function VRep(){const s=store(),m=repMonth,c=s.cfg;
 if(repTab==='prod')return repBar()+repProdHtml(s,m);
 if(repTab==='exp')return repBar()+repExpHtml(s);
 if(repTab==='stmt')return repStmtHtml(s,m);
 const invs=s.invoices.filter(v=>mkey(v.date)===m),sales=r2(invs.reduce((a,v)=>a+(+v.total||0),0)-retIn(s,d=>mkey(d)===m));
 const pays=s.payments.filter(p=>mkey(p.date)===m),coll=r2(pays.reduce((a,p)=>a+p.amount,0)+invs.reduce((a,v)=>a+(+v.paid||0),0));
 const rows=s.customers.map(x=>{const L=ledger(s,x.id);const ci=invs.filter(v=>v.customer_id===x.id);const buy=r2(ci.reduce((a,v)=>a+(+v.total||0),0)-(s.returns||[]).filter(r=>r.customer_id===x.id&&mkey(r.date)===m).reduce((t,r)=>t+(+r.value||0),0));const col=r2(pays.filter(p=>p.customer_id===x.id).reduce((a,p)=>a+p.amount,0)+ci.reduce((a,v)=>a+(+v.paid||0),0));return{c:x,L,buy,col,n:ci.length}});
 const out=r2(rows.reduce((a,r)=>a+Math.max(0,r.L.balance),0));
 const topBuy=rows.filter(r=>r.buy>0).sort((a,b)=>b.buy-a.buy).slice(0,10),topDebt=rows.filter(r=>r.L.balance>0).sort((a,b)=>b.L.balance-a.L.balance).slice(0,10);
 const G={};rows.forEach(r=>{const g=r.c.gov||'بدون محافظة';const o=G[g]=G[g]||{buy:0,col:0,debt:0,n:0};o.buy+=r.buy;o.col+=r.col;o.debt+=Math.max(0,r.L.balance);o.n+=r.n});
 const tr=(a,b,cls)=>'<tr><td>'+a+'</td><td class="n '+(cls||'')+'">'+b+'</td></tr>';
 const tb=(h,body)=>'<table class=rt><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+body+'</table>';
 let h=repBar()+'<div class="noprint"><div class=wlcm>📊 تقرير شهري</div><div class=sfbar><button class="add sm" onclick="shiftRep(-1)">›</button><b style="flex:1;text-align:center">'+mname(m)+'</b><button class="add sm" onclick="shiftRep(1)">‹</button></div><div class=bar2><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة التقرير</button> <button class="add sm" onclick="exportXlsx()">🗎 نسخة احتياطية (إكسل)</button> <button class="add sm grey" onclick="crMonth(0);go(\'collrep\')">🗎 كشف التحصيلات PDF</button></div></div>';
 h+='<div class=rep><div class=rhead><img class=lw src="'+GWORD+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+((c.cr||c.tax)?'<small>'+(c.cr?'س.ت: '+esc(c.cr):'')+(c.cr&&c.tax?' · ':'')+(c.tax?'ب.ض: '+esc(c.tax):'')+'</small>':'')+((c.address||c.phone)?'<small>'+[esc(c.address),c.phone?'ت: <bdi dir=ltr>'+esc(c.phone)+'</bdi>':''].filter(Boolean).join(' · ')+'</small>':'')+''+(c.rep?'<small>المندوب: '+esc(c.rep)+'</small>':'')+'<h2>تقرير شهر '+mname(m)+'</h2></div>'
 +tb(['البند','القيمة'],tr('عدد الفواتير',invs.length)+tr('مبيعات الشهر (ج)',num(sales))+tr('اتحصّل في الشهر (ج)',num(coll))+tr('إجمالي المتبقي عند العملاء حاليًا (ج)',num(out),'over')+(+c.target?tr('هدف التحصيل',num(c.target))+tr('نسبة تحقيق الهدف',Math.round(coll/c.target*100)+'%'):''))
 +'<h3>حسب المحافظة</h3>'+tb(['المحافظة','المبيعات','التحصيل','المتبقي'],Object.keys(G).sort((a,b)=>G[b].buy-G[a].buy).map(g=>'<tr><td>'+esc(g)+'</td><td class=n>'+num(G[g].buy)+'</td><td class=n>'+num(G[g].col)+'</td><td class="n over">'+num(G[g].debt)+'</td></tr>').join('')||'<tr><td colspan=4>لا يوجد</td></tr>')
 +'<h3>'+(topBuy.length>=10?'أكبر 10 عملاء شراءً':'أكبر عملاء شراءً')+'</h3>'+tb(['العميل','المركز','فواتير','المشتريات'],topBuy.map(r=>'<tr><td>'+esc(r.c.name)+'</td><td>'+esc(r.c.area||'')+'</td><td class=n>'+r.n+'</td><td class=n>'+num(r.buy)+'</td></tr>').join('')||'<tr><td colspan=4>لا مبيعات في الشهر ده</td></tr>')
 +'<h3>'+(topDebt.length>=10?'أكبر 10 عملاء مديونية':'أكبر عملاء مديونية')+'</h3>'+tb(['العميل','المركز','المتبقي'],topDebt.map(r=>'<tr><td>'+esc(r.c.name)+'</td><td>'+esc(r.c.area||'')+'</td><td class="n over">'+num(r.L.balance)+'</td></tr>').join('')||'<tr><td colspan=3>مفيش مديونيات 👍</td></tr>')
 +'<p class=hint>تاريخ الطباعة: '+fdate(TODAY())+'</p></div>';
 return h}

/* ===== نسخة إكسل ===== */
const _crcT=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=_crcT[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zipStore(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=v=>[v&255,(v>>8)&255],u32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255];
 files.forEach(f=>{const nm=enc.encode(f.name),d=typeof f.data==='string'?enc.encode(f.data):f.data,crc=crc32(d);
  const lh=new Uint8Array([0x50,0x4b,3,4,20,0,0,8,0,0,0,0,33,0,...u32(crc),...u32(d.length),...u32(d.length),...u16(nm.length),0,0]);
  parts.push(lh,nm,d);
  cen.push(new Uint8Array([0x50,0x4b,1,2,20,0,20,0,0,8,0,0,0,0,33,0,...u32(crc),...u32(d.length),...u32(d.length),...u16(nm.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(off)]),nm);
  off+=lh.length+nm.length+d.length});
 let cs=0;cen.forEach(x=>cs+=x.length);
 const end=new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cs),...u32(off),0,0]);
 const all=parts.concat(cen,[end]);let n=0;all.forEach(x=>n+=x.length);const out=new Uint8Array(n);let p=0;all.forEach(x=>{out.set(x,p);p+=x.length});return out}
function xesc(t){return String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function colL(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function sheetXml(rows){let x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="12" width="18" customWidth="1"/></cols><sheetData>';
 rows.forEach((r,ri)=>{x+='<row r="'+(ri+1)+'">';r.forEach((v,ci)=>{const ref=colL(ci)+(ri+1);
  if(typeof v==='number'&&isFinite(v))x+='<c r="'+ref+'"'+(ri===0?' s="1"':'')+'><v>'+v+'</v></c>';
  else x+='<c r="'+ref+'" t="inlineStr"'+(ri===0?' s="1"':'')+'><is><t xml:space="preserve">'+xesc(v==null?'':v)+'</t></is></c>'});x+='</row>'});
 return x+'</sheetData></worksheet>'}
function buildXlsx(sheets){const names=sheets.map(s=>s.name);
 const ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 const wb='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,i)=>'<sheet name="'+xesc(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 const wr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
 const st='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>';
 return zipStore([{name:'[Content_Types].xml',data:ct},{name:'_rels/.rels',data:rels},{name:'xl/workbook.xml',data:wb},{name:'xl/_rels/workbook.xml.rels',data:wr},{name:'xl/styles.xml',data:st}].concat(sheets.map((s,i)=>({name:'xl/worksheets/sheet'+(i+1)+'.xml',data:sheetXml(s.rows)}))))}
function backupSheets(s){const nm=id=>(cust(s,id)||{name:'؟'}).name,loc=id=>{const c=cust(s,id)||{};return [c.gov||'',c.area||'']};
 const C=[['الاسم','النوع','المحافظة','المركز','العنوان','التليفون','يوم التحصيل','رصيد افتتاحي','إجمالي الفواتير','المدفوع','المتبقي','ملاحظة']];
 s.customers.forEach(c=>{const L=ledger(s,c.id);C.push([c.name,c.type||'',c.gov||'',c.area||'',c.address||'',c.phone||'',+c.collectDay||0,r2(c.openingDebt),L.inv,L.paid,L.balance,c.note||''])});
 const I=[['رقم الفاتورة','التاريخ','العميل','المحافظة','المركز','عدد الأصناف','الإجمالي','المدفوع مع الفاتورة']];
 s.invoices.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id).forEach(v=>I.push([v.no,fdate(v.date),nm(v.customer_id),...loc(v.customer_id),v.lines.length,r2(v.total),r2(v.paid)]));
 const B=[['رقم الفاتورة','التاريخ','العميل','الصنف','الكمية','السعر','بعد الخصم','القيمة']];
 s.invoices.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id).forEach(v=>v.lines.forEach(l=>B.push([v.no,fdate(v.date),nm(v.customer_id),l.name||'',+l.qty||0,r2(l.price),r2(lineAfter(l)),r2(lineVal(l))])));
 const P=[['التاريخ','العميل','المحافظة','المركز','المبلغ','ملاحظة']];
 const pr=[];s.payments.forEach(p=>pr.push([p.date,[fdate(p.date),nm(p.customer_id),...loc(p.customer_id),r2(p.amount),p.note||'']]));
 s.invoices.forEach(v=>{if(+v.paid>0)pr.push([v.date,[fdate(v.date),nm(v.customer_id),...loc(v.customer_id),r2(v.paid),'مدفوع مع فاتورة #'+v.no]])});
 pr.sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).forEach(x=>P.push(x[1]));
 const D=[['العميل','المحافظة','المركز','التليفون','المتبقي','آخر دفعة','أقدم فاتورة']];
 s.customers.map(c=>({c,L:ledger(s,c.id)})).filter(x=>x.L.balance>0).sort((a,b)=>b.L.balance-a.L.balance).forEach(x=>{const lp=x.L.pays[x.L.pays.length-1];D.push([x.c.name,x.c.gov||'',x.c.area||'',x.c.phone||'',x.L.balance,lp?fdate(lp.date):'',x.L.invs.length?fdate(x.L.invs[0].date):''])});
 const R=[['التاريخ','العميل','رقم الفاتورة','الأصناف','قيمة المرتجع','اتردّ فلوس','ملاحظة']];(s.returns||[]).forEach(r=>{const v=s.invoices.find(x=>x.id===r.invoice_id)||{lines:[]};R.push([fdate(r.date),nm(r.customer_id),v.no||'',r.lines.map(x=>((v.lines[x.i]||{}).name||'')+' × '+x.qty).join('، '),r2(r.value),r2(r.refund),r.note||''])});
 const K=[['الصنف','السعر','المخزون (علب)']];s.products.forEach(p=>K.push([p.name,r2(p.price),tracked(p)?+p.stock:'']));
 return [{name:'العملاء',rows:C},{name:'الفواتير',rows:I},{name:'بنود الفواتير',rows:B},{name:'التحصيلات',rows:P},{name:'المديونيات',rows:D},{name:'المرتجعات',rows:R},{name:'المخزون',rows:K},{name:'أعمار الديون',rows:agingSheet(s)}]}
window.exportXlsx=()=>{try{const s=store();localStorage.setItem(KEY+'.lastbk',TODAY());const bytes=buildXlsx(backupSheets(s)),name='CURE-backup-'+TODAY()+'.xlsx';
 if(window.BHPBridge&&BHPBridge.saveFile){let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));BHPBridge.saveFile(name,btoa(bin));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}catch(e){alert('حصلت مشكلة في عمل النسخة: '+e.message)}};

/* ===== كشف التحصيلات (PDF / طباعة) ===== */
function monthStart(k){return k+'-01'}
function monthEnd(k){const y=+k.slice(0,4),m=+k.slice(5,7);return k+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0')}
let crFrom=monthStart(TODAY().slice(0,7)),crTo=TODAY();
window.crSet=(f,v)=>{if(f==='from')crFrom=v;else crTo=v;render()};
window.crMonth=d=>{let k=TODAY().slice(0,7);if(d){let y=+k.slice(0,4),m=+k.slice(5,7)+d;if(m<1){m=12;y--}k=y+'-'+String(m).padStart(2,'0')}crFrom=monthStart(k);crTo=d?monthEnd(k):monthEnd(k);render()};
function collItems(s,from,to){const nm=id=>cust(s,id)||{name:'؟'},it=[];
 s.payments.forEach(p=>{if(p.date>=from&&p.date<=to)it.push({date:p.date,c:nm(p.customer_id),amt:+p.amount||0,note:(p.method?payName(p.method)+' ':'')+(p.note||'')})});
 s.invoices.forEach(v=>{if(+v.paid>0&&v.date>=from&&v.date<=to)it.push({date:v.date,c:nm(v.customer_id),amt:+v.paid,note:'مدفوع مع فاتورة #'+v.no})});
 return it.sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.c.name.localeCompare(b.c.name,'ar'))}
function VCollRep(){const s=store(),c=s.cfg,from=crFrom,to=crTo,it=collItems(s,from,to),tot=r2(it.reduce((a,x)=>a+x.amt,0));
 const per={};it.forEach(x=>{const k=x.c.name;per[k]=r2((per[k]||0)+x.amt)});
 const pk=Object.keys(per).sort((a,b)=>per[b]-per[a]);
 let h='<div class=noprint><div class=wlcm>🗎 كشف التحصيلات</div><div class=sec><div class=inl><label class=fl>من<input type=date value="'+from+'" onchange="crSet(\'from\',this.value)"></label><label class=fl>إلى<input type=date value="'+to+'" onchange="crSet(\'to\',this.value)"></label></div>'
 +'<div class=bar2><button class="add sm grey" onclick="crMonth(0)">الشهر ده</button> <button class="add sm grey" onclick="crMonth(-1)">الشهر اللي فات</button></div>'
 +'<div class=bar2><button class="add sm" onclick="printAs(\'portrait\')">🗎 حفظ PDF / طباعة</button></div><p class=hint>دوس «حفظ PDF / طباعة» وبعدين اختار «حفظ كـ PDF» من شاشة الطباعة، وابعت الملف للإدارة.</p></div></div>'
 +'<div class=rep><div class=rhead><img class=lw src="'+GLOGO+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+((c.cr||c.tax)?'<small>'+(c.cr?'س.ت: '+esc(c.cr):'')+(c.cr&&c.tax?' · ':'')+(c.tax?'ب.ض: '+esc(c.tax):'')+'</small>':'')+(c.address?'<small>'+esc(c.address)+(c.phone?' · '+esc(c.phone):'')+'</small>':'')+'<h2>كشف التحصيلات</h2><small>من '+fdate(from)+' إلى '+fdate(to)+(c.rep?' · المندوب: '+esc(c.rep):'')+'</small></div>'
 +'<table class=rt><thead><tr><th>#</th><th>يوم التحصيل</th><th>العميل</th><th>المبلغ</th><th>ملاحظة</th></tr></thead><tbody>'
 +(it.length?it.map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+fdate(x.date)+'</td><td>'+esc(x.c.name)+'<small class=hint> '+esc(locTxt(x.c))+'</small></td><td class=n>'+num(x.amt)+'</td><td>'+esc(x.note)+'</td></tr>').join(''):'<tr><td colspan=5>مفيش تحصيلات في الفترة دي</td></tr>')
 +'</tbody><tfoot><tr><th colspan=3>الإجمالي ('+it.length+' تحصيل · '+pk.length+' عميل)</th><th class=n>'+num(tot)+'</th><th></th></tr></tfoot></table>'
 +(pk.length?'<h3>إجمالي كل عميل</h3><table class=rt><thead><tr><th>العميل</th><th>الإجمالي</th></tr></thead><tbody>'+pk.map(k=>'<tr><td>'+esc(k)+'</td><td class=n>'+num(per[k])+'</td></tr>').join('')+'</tbody></table>':'')
 +'<div class=sigs><span>المندوب: ........................</span><span>اعتماد الإدارة: ........................</span></div><p class=hint>تاريخ الطباعة: '+fdate(TODAY())+'</p></div>';
 return h}

/* ===== تصدير أعمار الديون ===== */
function agingSheet(s){const H=[['العميل','المحافظة','المركز','٠–٣٠','٣١–٦٠','٦١–٩٠','أكتر من ٩٠','الإجمالي','أقدم فاتورة','عمر أقدم فاتورة (يوم)']];
 const rows=s.customers.map(c=>({c:c,A:agingFor(s,c.id)})).filter(x=>x.A.total>0).sort((a,b)=>b.A.total-a.A.total);
 const T={b1:0,b2:0,b3:0,b4:0,total:0};rows.forEach(r=>{['b1','b2','b3','b4','total'].forEach(k=>T[k]=r2(T[k]+r.A[k]))});
 rows.forEach(r=>H.push([r.c.name,r.c.gov||'',r.c.area||'',r.A.b1,r.A.b2,r.A.b3,r.A.b4,r.A.total,r.A.oldest?(r.A.oldest.date?fdate(r.A.oldest.date):'رصيد افتتاحي'):'',r.A.oldest?r.A.oldest.days:'']));
 H.push(['الإجمالي','','',T.b1,T.b2,T.b3,T.b4,T.total,'','']);return H}
window.exportAgingXlsx=()=>{try{const s=store(),bytes=buildXlsx([{name:'أعمار الديون',rows:agingSheet(s)}]),name='AGING-'+TODAY()+'.xlsx';
 if(window.BHPBridge&&BHPBridge.saveFile){let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));BHPBridge.saveFile(name,btoa(bin));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}catch(e){alert('حصلت مشكلة في التصدير: '+e.message)}};


/* ===== إعدادات الخط ===== */
const FONTS=[['','الافتراضي (زي دلوقتي)'],['Cairo','Cairo'],['Tajawal','Tajawal'],['Almarai','Almarai'],['IBM Plex Sans Arabic','IBM Plex Sans Arabic'],['Noto Kufi Arabic','Noto Kufi Arabic']];
const FSIZES=[[90,'صغير'],[100,'عادي'],[110,'كبير'],[120,'أكبر'],[130,'الأكبر']];
const FWEIGHTS=[[400,'عادي'],[500,'متوسط'],[600,'عريض']];
function fontCfg(){let s={};try{s=(typeof store==='function')?store():{}}catch(e){s={}}const f=(s.cfg&&s.cfg.font)||{};return{family:f.family||'',size:+f.size||100,weight:+f.weight||400}}
function applyFont(){const c=fontCfg(),r=document.documentElement;
 r.style.setProperty('--fs',String((c.size||100)/100));
 r.style.setProperty('--fw',String(c.weight||400));
 r.style.setProperty('--ff',c.family?('"'+c.family+'",Segoe UI,Tahoma,Arial,sans-serif'):'Segoe UI,Tahoma,Arial,sans-serif');
 if(c.family){const id='gf-'+c.family.replace(/\s+/g,'_');if(!document.getElementById(id)){const l=document.createElement('link');l.id=id;l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(c.family).replace(/%20/g,'+')+':wght@400;500;600;700&display=swap';document.head.appendChild(l)}}}
window.setFont=(k,v)=>{const s=store();s.cfg.font=s.cfg.font||{};s.cfg.font[k]=(k==='size'||k==='weight')?+v||0:v;save(s);applyFont();render()};
function fontSec(){const c=fontCfg();
 return '<div class=sec><h3>الخط</h3>'
 +'<label class=fl>نوع الخط<select onchange="setFont(\'family\',this.value)">'+FONTS.map(f=>'<option value="'+f[0]+'" '+(f[0]===c.family?'selected':'')+'>'+f[1]+'</option>').join('')+'</select></label>'
 +'<label class=fl>حجم الخط<select onchange="setFont(\'size\',this.value)">'+FSIZES.map(f=>'<option value="'+f[0]+'" '+(f[0]===c.size?'selected':'')+'>'+f[1]+'</option>').join('')+'</select></label>'
 +'<label class=fl>سُمك الخط<select onchange="setFont(\'weight\',this.value)">'+FWEIGHTS.map(f=>'<option value="'+f[0]+'" '+(f[0]===c.weight?'selected':'')+'>'+f[1]+'</option>').join('')+'</select></label>'
 +'<p class=hint>الخطوط دي مجانية. أول مرة تختار خط جديد محتاج إنترنت مرة واحدة بس، وبعدها بيتحفظ. الاختيار بيتحفظ في حسابك وبيشتغل على كل الأجهزة وفي الطباعة.</p>'
 +'<button class="add sm grey" onclick="setFont(\'family\',\'\');setFont(\'size\',100);setFont(\'weight\',400)">رجّع الخط الافتراضي</button></div>'}
(function(){try{const _r=window.render;if(typeof _r==='function'&&!window.__fwrap){window.render=function(){const o=_r.apply(this,arguments);try{applyFont()}catch(e){}return o};window.__fwrap=1}}catch(e){}try{applyFont()}catch(e){}})();


/* ===== توريد للشركة + بيان الشهر ===== */
function depsOf(s){return s.deps||[]}
function cashRows(s,m){const out=[];
 s.payments.filter(p=>mkey(p.date)===m).forEach(p=>out.push({d:p.date,kind:'in',who:(cust(s,p.customer_id)||{}).name||'—',note:'دفعة · '+payName(p.method),amt:r2(+p.amount||0)}));
 s.invoices.filter(v=>mkey(v.date)===m).forEach(v=>{const a=r2(+v.paid||0);if(a>0)out.push({d:v.date,kind:'in',who:(cust(s,v.customer_id)||{}).name||'—',note:'فاتورة '+(v.no||''),amt:a})});
 return out}
function depRows(s,m){return depsOf(s).filter(d=>mkey(d.date)===m).map(d=>({d:d.date,kind:'out',who:'توريد للشركة',note:payName(d.method)+(d.receipt?' · إيصال '+d.receipt:'')+(d.note?' · '+d.note:''),amt:r2(+d.amount||0),raw:d}))}
function stmtData(s,m){
 const before=d=>String(d||'')<m+'-01';
 const colB=r2(s.payments.filter(p=>before(p.date)).reduce((a,p)=>a+(+p.amount||0),0)+s.invoices.filter(v=>before(v.date)).reduce((a,v)=>a+(+v.paid||0),0));
 const depB=r2(depsOf(s).filter(d=>before(d.date)).reduce((a,d)=>a+(+d.amount||0),0));
 const open=r2(colB-depB);
 const rows=cashRows(s,m).concat(depRows(s,m)).sort((a,b)=>String(a.d).localeCompare(String(b.d))||(a.kind==='in'?-1:1));
 const tin=r2(rows.filter(r=>r.kind==='in').reduce((a,r)=>a+r.amt,0));
 const tout=r2(rows.filter(r=>r.kind==='out').reduce((a,r)=>a+r.amt,0));
 let bal=open;rows.forEach(r=>{bal=r2(bal+(r.kind==='in'?r.amt:-r.amt));r.bal=bal});
 return {open:open,tin:tin,tout:tout,rows:rows,close:r2(open+tin-tout)}}
let depDraft=null;
function VDep(){const s=store(),m=repMonth,D=stmtData(s,m);
 if(!depDraft)depDraft={date:TODAY(),amount:'',method:'cash',receipt:'',note:''};
 const dl=depsOf(s).filter(d=>mkey(d.date)===m).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const row=(l,v,cls)=>'<div class=row><span class=g>'+l+'</span><b'+(cls?' class='+cls:'')+'>'+num(v)+'</b></div>';
 return '<div class=wlcm>💰 توريد للشركة</div>'
 +'<div class="noprint"><div class=sfbar><button class="add sm" onclick="shiftRep(-1)">›</button><b style="flex:1;text-align:center">'+mname(m)+'</b><button class="add sm" onclick="shiftRep(1)">‹</button></div></div>'
 +'<div class=sec><h3>تسجيل توريد جديد</h3><div class=inl><label class=fl>المبلغ (جنيه)<input type=number step=0.01 min=0 value="'+esc(depDraft.amount)+'" oninput="setDep(\'amount\',this.value)"></label><label class=fl>التاريخ<input type=date value="'+esc(depDraft.date)+'" oninput="setDep(\'date\',this.value)"></label></div>'
 +'<div class=inl><label class=fl>الطريقة<select onchange="setDep(\'method\',this.value)">'+payOpts(depDraft.method)+'</select></label><label class=fl>رقم إيصال التوريد<input value="'+esc(depDraft.receipt)+'" oninput="setDep(\'receipt\',this.value)"></label></div>'
 +'<label class=fl>ملاحظات<input value="'+esc(depDraft.note)+'" oninput="setDep(\'note\',this.value)"></label>'
 +'<button class="add" onclick="saveDep()">＋ سجّل التوريد</button><p class=hint>التوريد بيتحسب في بيان الشهر بس، ومش بيغيّر أي فاتورة أو تحصيل قديم.</p></div>'
 +'<div class=sec><h3>توريدات '+mname(m)+'</h3>'+(dl.length?dl.map(d=>'<div class=row><span class=g>'+fdate(d.date)+' · '+payName(d.method)+(d.receipt?' · إيصال '+esc(d.receipt):'')+(d.note?'<br><small>'+esc(d.note)+'</small>':'')+'</span><b>'+num(d.amount)+'</b><button class=x onclick="delDep('+d.id+')">✕</button></div>').join(''):'<p class=hint>مفيش توريد في الشهر ده.</p>')+'</div>'
 +'<div class=sec><h3>ملخص '+mname(m)+'</h3>'+row('رصيد أول الشهر',D.open)+row('إجمالي التحصيل',D.tin)+row('إجمالي التوريد',D.tout)+row('المتبقي معاك آخر الشهر',D.close,'over')
 +'<button class="add sm grey" onclick="setRepTab(\'stmt\')">🖨 بيان الشهر للطباعة</button></div>'}
window.setDep=(k,v)=>{if(!depDraft)depDraft={date:TODAY(),amount:'',method:'cash',receipt:'',note:''};depDraft[k]=v};
window.saveDep=()=>{const s=store(),a=r2(+depDraft.amount||0);
 if(!(a>0)){alert('اكتب مبلغ التوريد الأول.');return}
 if(!depDraft.date){alert('اختار تاريخ التوريد.');return}
 s.deps=s.deps||[];
 s.deps.push({id:(depsOf(s).reduce((mx,d)=>Math.max(mx,+d.id||0),0)+1),date:depDraft.date,amount:a,method:(PAYM.some(x=>x[0]===depDraft.method)?depDraft.method:'cash'),receipt:String(depDraft.receipt||'').trim(),note:String(depDraft.note||'').trim()});
 save(s);repMonth=String(depDraft.date).slice(0,7);depDraft={date:TODAY(),amount:'',method:'cash',receipt:'',note:''};render()};
window.delDep=id=>{if(!confirm('تمسح التوريد ده؟'))return;const s=store();s.deps=depsOf(s).filter(d=>d.id!==id);save(s);render()};
function repStmtHtml(s,m){const c=s.cfg,D=stmtData(s,m);
 const body=D.rows.map(r=>'<tr><td>'+fdate(r.d)+'</td><td>'+esc(r.who)+(r.note?'<br><small>'+esc(r.note)+'</small>':'')+'</td><td class=n>'+(r.kind==='in'?num(r.amt):'—')+'</td><td class="n over">'+(r.kind==='out'?num(r.amt):'—')+'</td><td class=n>'+num(r.bal)+'</td></tr>').join('')||'<tr><td colspan=5>مفيش حركة في الشهر ده</td></tr>';
 return repBar()+'<div class="noprint"><div class=sfbar><button class="add sm" onclick="shiftRep(-1)">›</button><b style="flex:1;text-align:center">'+mname(m)+'</b><button class="add sm" onclick="shiftRep(1)">‹</button></div><div class=bar2><button class="add sm grey" onclick="printAs(\'portrait\')">🖨 طباعة / PDF</button> <button class="add sm" onclick="go(\'dep\')">＋ توريد جديد</button></div></div>'
 +'<div class=rep><div class=rhead><img class=lw src="'+repLogo()+'" alt=""><b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+((c.cr||c.tax)?'<small>'+(c.cr?'س.ت: '+esc(c.cr):'')+(c.cr&&c.tax?' · ':'')+(c.tax?'ب.ض: '+esc(c.tax):'')+'</small>':'')+'<h2>بيان تحصيل وتوريد — '+mname(m)+'</h2></div>'
 +'<table class=rt><tr><th>التاريخ</th><th>البيان</th><th>تحصيل (ج)</th><th>توريد (ج)</th><th>الرصيد (ج)</th></tr>'
 +'<tr><td colspan=4><b>رصيد أول الشهر</b></td><td class=n><b>'+num(D.open)+'</b></td></tr>'
 +body
 +'<tr><td colspan=2><b>إجمالي التحصيل</b></td><td class=n><b>'+num(D.tin)+'</b></td><td class=n>—</td><td class=n>—</td></tr>'
 +'<tr><td colspan=2><b>إجمالي التوريد</b></td><td class=n>—</td><td class="n over"><b>'+num(D.tout)+'</b></td><td class=n>—</td></tr>'
 +'<tr><td colspan=4><b>المتبقي معاك آخر الشهر</b></td><td class=n><b>'+num(D.close)+'</b></td></tr>'
 +'</table><p class=hint>تاريخ الطباعة: '+fdate(TODAY())+'</p><p class=hint style="text-align:center;margin-top:16px;font-size:calc(11px * var(--fs,1))">PHARMA CURE · 01023909945</p></div>'}

/* ===== المظهر (دارك / لايت + لون التطبيق) ===== */
const ACCENTS=[['كحلي','#2d3198','#4a52d0','#141750'],['أزرق','#1d4ed8','#3b82f6','#172554'],['بنفسجي','#6d28d9','#8b5cf6','#2e1065'],['تركواز','#0d9488','#14b8a6','#134e4a'],['نبيتي','#b91c1c','#ef4444','#450a0a'],['برتقالي','#b45309','#f59e0b','#451a03']];
const THKEY=KEY+'.theme';
function thGet(){try{const o=JSON.parse(localStorage.getItem(THKEY))||{};return{m:o.m==='dark'?'dark':'light',a:(o.a>=0&&o.a<ACCENTS.length)?+o.a:0}}catch(e){return{m:'light',a:0}}}
function thSet(p){const t=Object.assign(thGet(),p);try{localStorage.setItem(THKEY,JSON.stringify(t))}catch(e){}thApply();if(typeof render==='function')render()}
window.thSetMode=m=>thSet({m:m});
window.thSetAccent=i=>thSet({a:+i||0});
function thApply(){const t=thGet(),a=ACCENTS[t.a]||ACCENTS[0],d=t.m==='dark';
 const r=document.documentElement;r.setAttribute('data-th',d?'dark':'light');
 r.style.setProperty('--acc',a[1]);r.style.setProperty('--acc2',a[2]);r.style.setProperty('--accD',a[3]);
 let s=document.getElementById('thm');if(!s){s=document.createElement('style');s.id='thm';document.head.appendChild(s)}
 const acc='header{background:linear-gradient(135deg,'+a[3]+','+a[1]+')!important}'
  +'button.add,a.add{background:'+a[1]+'!important}.add.grey{background:#5b6472!important}'
  +'nav button.on{background:'+a[2]+'!important;color:#fff!important}'
  +'.sec h3,.row .no{color:'+(d?a[2]:a[1])+'!important}'
  +'.card b{color:'+(d?a[2]:a[1])+'!important}'
  +'.wlcm{background:linear-gradient(135deg,'+a[3]+','+a[1]+')!important}.bar i{background:'+a[2]+'!important}'
  +'nav{scrollbar-width:none;-ms-overflow-style:none}nav::-webkit-scrollbar{display:none;height:0;width:0}';
 const dark=d?('@media screen{'
   +'body{background:#0e1420;color:#e7ecf6}'
   +'.card,.panel,.sec,#lst,.dcard,.prow,.gblock,.line,.gate,.wbox{background:#172032!important;color:#e7ecf6!important;box-shadow:0 1px 3px #0006}'
   +'.sec .row,#lst .row{background:#172032!important}'
   +'.row{border-bottom-color:#243049}'
   +'input,select,textarea{background:#0f1726!important;color:#e7ecf6!important;border-color:#2b3750}'
   +'.hint,.card small,.gate .hint,.sec small,.prow small{color:#b3c0d4!important}'
   +'.sfbar input,.sfbar select{background:#0f1726!important;color:#e7ecf6!important}'
   +'nav button{color:#d3dced}.gt{border-color:#243049}'+' .sfbar{background:#172032!important;box-shadow:none;border:1px solid #243049}'+'.sfbar b{color:#e7ecf6!important}.bar{background:#243049}.bar i{background:'+a[2]+'!important}'
   +'.rep,.rep *,.pinvw,.pinvw *{background-color:#fff!important;color:#000!important}'
   +'.rep,.pinvw{background:#fff!important}'
   +'.rep th,.pinv th,.pt th{background:#2d3198!important;color:#fff!important}'
   +'.ph td,.ph td b,.ph td small{background-color:#2d3198!important;color:#fff!important}'
   +'.rep h2,.rep h3,.rep b,.rep td{color:#000!important}'
   +'.rep td.over,.pinv td.over,.pt td.over{color:#c1121f!important}'
   +'.rep .hint,.rep small,.pinv small{color:#3a4256!important}'
   +'}') : '';
 const pr='@media print{'
   +'html,body{background:#fff!important;color:#000!important}'
   +'.rep,.rep *,.pinvw,.pinvw *{color:#000!important;box-shadow:none!important;text-shadow:none!important}'
   +'.rep,.pinvw,.pinv{background:#fff!important}'
   +'.rep h2,.rep h3,.rep b,.rep td,.pinv td,.pt td{color:#000!important}'
   +'.rep th,.pinv th,.pt th,.ps th,.pi th{background:#fff!important;color:#000!important}'
   +'.ph td,.ph td b,.ph td small{background-color:#fff!important;color:#000!important}'
   +'.ph .a b{color:var(--pfx,#000)!important}'
   +'.rep td.over,.pinv td.over,.pt td.over,.over{color:#000!important;font-weight:700!important}'
   +'.rep .hint,.rep small{color:#000!important}'
   +'.rt td,.pt td,.rt th,.pt th,.ps td,.ps th,.pi td,.pi th,.ptot td{border-color:#000!important}'
   +'}';
 s.textContent=acc+dark+pr;
 if(!document.getElementById('thmprint')){const p=document.createElement('style');p.id='thmprint';p.textContent='@media print{body{background:#fff!important;color:#000!important}}';document.head.appendChild(p)}
}
function lookTab(){const t=thGet();
 return '<div class=sec><h3>الوضع</h3><div class=inl><button class="add sm '+(t.m==='dark'?'grey':'')+'" onclick="thSetMode(\'light\')">☀ لايت</button><button class="add sm '+(t.m==='dark'?'':'grey')+'" onclick="thSetMode(\'dark\')">☽ دارك</button></div><p class=hint>الاختيار بيتحفظ على الجهاز ويفضل زي ما هو.</p></div>'
 +'<div class=sec><h3>لون التطبيق</h3><div class=inl>'+ACCENTS.map((c,i)=>'<button onclick="thSetAccent('+i+')" title="'+c[0]+'" style="flex:none;padding:0;min-height:0;width:44px;height:44px;border-radius:50%;border:3px solid '+(i===t.a?'#fc0206':'transparent')+';background:'+c[1]+';cursor:pointer"></button>').join('')+'</div><p class=hint>اللون الحالي: '+ACCENTS[t.a][0]+'.</p></div>'+fontSec()}

/* ===== الحساب ===== */
function accErr(e){const c=((e&&e.code)||(e&&e.message)||'')+'';
 if(/wrong-password|invalid-credential|invalid-login/.test(c))return 'كلمة السر الحالية غلط.';
 if(/requires-recent-login|recent/.test(c))return 'محتاج تسجيل دخول حديث. اعمل خروج وادخل تاني وجرب.';
 if(/email-already-in-use/.test(c))return 'الإيميل ده مستخدم في حساب تاني.';
 if(/invalid-email/.test(c))return 'صيغة الإيميل مش صح.';
 if(/weak-password/.test(c))return 'كلمة السر الجديدة ضعيفة (٦ حروف على الأقل).';
 if(/network/.test(c))return 'مفيش إنترنت.';
 if(/too-many/.test(c))return 'محاولات كتير، استنى شوية وجرب تاني.';
 if(/no-user/.test(c))return 'مش مسجل دخول.';
 return 'حصلت مشكلة: '+c}
function accTab(){
 return '<div class=sec><h3>كلمة سر البرنامج</h3><p class=hint>البرنامج بيفتح بكلمة سر على الجهاز ده — مفيش إيميل ومش محتاج إنترنت.</p>'
 +'<label class=fl>كلمة السر الحالية<input id=lk0 type=password autocomplete=current-password></label>'
 +'<label class=fl>كلمة السر الجديدة<input id=lk1 type=password autocomplete=new-password></label>'
 +'<label class=fl>تأكيد كلمة السر الجديدة<input id=lk2 type=password autocomplete=new-password></label>'
 +'<button class="add sm" onclick="localChangePass()">تغيير كلمة السر</button> <button class="add sm grey" onclick="localLock()">🔒 اقفل البرنامج</button>'
 +'<p class=hint>لو نسيتها: زرار «نسيت كلمة السر» في شاشة القفل بيمسح بيانات الجهاز المحلية بس — أي حاجة مش متزامنة مع السحابة هتتفقد.</p></div>'
 +(window.cloudPanel?'':'<div class=sec><h3>السحابة (اختياري)</h3><p class=hint>مش مربوطة. البرنامج شغال محلي تمامًا؛ الربط بيخلي البيانات تتزامن بين الأجهزة — دمج بند بند، ومفيش كتابة فوق بيانات موجودة ببيانات فاضية.</p><button class="add sm grey" onclick="cloudBoot()">☁ ربط بالسحابة</button><p class=hint>الربط محتاج إنترنت مرة واحدة. لو مش عايز، سيبها زي ما هي.</p></div>');}
thApply();


/* ============================================================
   قالب الفاتورة — نسخة مدمجة (المصدر: docs/shared/invoice-print.js).
   v1 · 2026-12-27
   ============================================================ */
/* ==========================================================================
   قالب الفاتورة المشترك — جاما · فارما لصحة أفضل · فارما كيور
   v1 · 2026-12-27
   الهيدر · بيانات العميل · جدول الأصناف · الإجماليات · التوقيعات · الفوتر
   نفس الترتيب ونفس الأصناف في التلات برامج. الفرق: اللوجو + اللون (--pfx في
   style.css) + بيانات الشركة من الإعدادات.
   أي تعديل في شكل الفاتورة يتعمل هنا مرة واحدة.
   ========================================================================== */
(function(){
  function invHtmlShared(s,v,opt){
    opt=opt||{};
    const c=s.cfg||{};
    const cu=(typeof cust==='function'?cust(s,v.customer_id):null)||{name:'',area:''};
    const logo=opt.logo?'<img class=lw src="'+opt.logo+'" alt="">':'';
    const fillTo=Math.max(5,v.lines.length);
    const rows=v.lines.map((l,i)=>'<tr'+(i%2?' class=alt':'')+'><td>'+(i+1)+'</td><td class=nm>'+esc(l.name)+'</td><td>'+esc(fexp(l.expiry)||'—')+'</td><td>'+esc(l.batch||'—')+'</td><td>'+num(l.qty)+'</td><td>'+num(l.price)+'</td><td>'+num(l.base)+'%</td><td>'+(l.cash===''||l.cash==null?'':num(l.cash)+'%')+'</td><td>'+(l.bonus===''||l.bonus==null?'':num(l.bonus)+'%')+'</td><td>'+num(lineAfter(l))+'</td><td><b>'+num(lineVal(l))+'</b></td></tr>').join('');
    let fill='';for(let i=v.lines.length;i<fillTo;i++)fill+='<tr class="fill'+(i%2?' alt':'')+'"><td>&nbsp;</td>'+'<td></td>'.repeat(10)+'</tr>';
    const dc=(+((v.dc||{}).v)>0);
    return '<div class="pinvw'+(opt.deskOnly?' deskonly':'')+'"><div class="pinv'+(v.lines.length<=20?' one':'')+'">'
      +'<table class=ph><tr><td class=a>'+logo+'<b>'+esc(c.company_ar)+'</b><small>'+esc(c.company_en)+'</small>'+(c.address?'<small>'+esc(c.address)+(c.phone?' · '+esc(c.phone):'')+'</small>':'')+'</td><td class=b>فاتورة</td><td class=c>'+(c.cr?'<b>س.ت: <bdi dir=ltr>'+esc(c.cr)+'</bdi></b>':'')+(c.tax?'<b>ب.ض: <bdi dir=ltr>'+esc(c.tax)+'</bdi></b>':'')+'</td></tr></table>'
      +'<table class=pi><tr><th>اسم العميل</th><td><b>'+esc(cu.name)+'</b></td><th>التاريخ</th><td>'+fdate(v.date)+'</td></tr><tr><th>المنطقة</th><td>'+esc(locTxt(cu))+'</td><th>رقم الفاتورة</th><td>'+esc(v.no||'')+'</td></tr></table>'
      +'<table class=pt><colgroup><col style="width:4%"><col style="width:23%"><col style="width:10%"><col style="width:9%"><col style="width:6%"><col style="width:8%"><col style="width:9%"><col style="width:6%"><col style="width:6%"><col style="width:11%"><col style="width:8%"></colgroup><thead><tr><th>م</th><th>الصنف</th><th>الصلاحية</th><th>التشغيلة</th><th>الكمية</th><th>السعر</th><th>الخصم الأساسي</th><th>نقدي</th><th>بونص</th><th>السعر بعد الخصم</th><th>القيمة</th></tr></thead><tbody>'+rows+fill+'</tbody></table>'
      +'<table class=ptot>'+(dc?'<tr><td class=l>الإجمالي قبل خصم العميل</td><td class=w></td><td class=n>'+num(invTotal(v.lines))+'</td></tr><tr><td class=l>خصم العميل ('+esc(dcTxt(v.dc))+')</td><td class=w></td><td class=n>-'+num(discAmt(v.dc,invTotal(v.lines)))+'</td></tr>':'')+'<tr><td class=l>الإجمالي</td><td class=w>'+esc(tafqeet(v.total))+'</td><td class=n>'+num(v.total)+'</td></tr></table>'
      +(v.note?'<p class=pnote>ملاحظة: '+esc(v.note)+'</p>':'')
      +'<table class=ps><tr><th>اسم المندوب</th><th>اسم مستلم البضاعة</th><th>ختم المكان</th></tr><tr><td></td><td></td><td></td></tr></table>'
      +'<div class=pfoot><span>'+esc(c.company_ar||'')+(c.phone?' · ت: <bdi dir=ltr>'+esc(c.phone)+'</bdi>':'')+(c.address?' · '+esc(c.address):'')+'</span><span class=fno>فاتورة رقم '+esc(v.no||'')+' · '+fdate(v.date)+'</span></div>'
      +'</div></div>'
      +(opt.after||'');
  }
  window.invHtmlShared=invHtmlShared;
})();

/* ==========================================================================
   البوابة المحلية — كلمة سر على الجهاز، بدون إنترنت وبدون إيميل.
   أول تشغيل: تحديد كلمة سر. بعدها: البرنامج بيفتح على طول.
   السحابة اختيارية من الإعدادات (cloud.js بيتحمّل بس لما تحتاجه).
   ========================================================================== */
(function(){
  const LK='cure.lock',KEY='cure.v1',TRYK='cure.lock.try';
  const enc=new TextEncoder();
  const b64=b=>btoa(String.fromCharCode.apply(null,new Uint8Array(b)));
  const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const hasSub=!!(window.crypto&&crypto.subtle&&crypto.subtle.importKey);
  async function hsh(pass,salt,iter){
    if(hasSub){
      const k=await crypto.subtle.importKey('raw',enc.encode(pass),{name:'PBKDF2'},false,['deriveBits']);
      const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:ub64(salt),iterations:iter,hash:'SHA-256'},k,256);
      return b64(bits);
    }
    let h=2166136261;const s=salt+'|'+pass;
    for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
    return 'f'+((h>>>0).toString(16));
  }
  const lkRec=()=>{try{return JSON.parse(localStorage.getItem(LK))||null}catch(e){return null}};
  const clFlag=()=>{try{return JSON.parse(localStorage.getItem('cure.cloud'))||{}}catch(e){return {}}};
  const el=id=>document.getElementById(id);
  function gate(html){const n=el('nav');if(n)n.innerHTML='';el('app').innerHTML='<div class=gate>'+html+'</div>'}
  function passErr(p){
    if(!p||p.length<4)return 'كلمة السر ٤ خانات على الأقل';
    if(/^\d+$/.test(p)&&p.length>6)return 'الرقم السري ٤ لـ٦ أرقام';
    return '';
  }
  window.loadCloud=function(){
    if(window.__cloudLoaded)return Promise.resolve();
    window.__cloudLoaded=true;
    return import('./cloud.js?v='+Date.now()).catch(e=>{window.__cloudLoaded=false;throw e});
  };
  function afterUnlock(){
    window.__cureUnlocked=true;
    const n=el('nav');if(n)n.innerHTML='';
    const a=el('app');if(a)a.innerHTML='';
    if(typeof render==='function')render();
    if(clFlag().linked){window.loadCloud().then(()=>{if(window.cureCloudStart)cureCloudStart()}).catch(()=>{})}
  }
  window.localLock=function(){window.__cureUnlocked=false;lockScreen()};
  window.cloudBoot=function(){
    window.loadCloud().then(()=>{if(window.cureCloudStart)cureCloudStart();if(typeof render==='function')render()}).catch(()=>alert('الربط بالسحابة محتاج إنترنت'));
  };
  function setupScreen(msg){
    gate('<img class="bhpmark big" src="logo.svg" alt="PC"><h2>فارما كيور</h2>'
      +'<p class=hint>أول تشغيل: حدد كلمة سر للبرنامج على الجهاز ده.</p>'
      +'<form id=lkform><input id=lk1 type=password inputmode=numeric autocomplete=new-password placeholder="كلمة السر (٤ خانات على الأقل)">'
      +'<input id=lk2 type=password inputmode=numeric autocomplete=new-password placeholder="تأكيد كلمة السر">'
      +'<button class=add>حفظ وفتح البرنامج</button></form>'
      +(msg?'<p class=over>'+msg+'</p>':'')
      +'<p class=hint>الكلمة بتتحفظ مشفّرة على الجهاز. مفيش إيميل ومفيش إنترنت.</p>');
    const f=el('lkform');
    f.onsubmit=async ev=>{
      ev.preventDefault();
      const p=el('lk1').value,q=el('lk2').value,e=passErr(p);
      if(e){setupScreen(e);return}
      if(p!==q){setupScreen('الكلمتين مش زي بعض');return}
      const salt=b64(crypto.getRandomValues(new Uint8Array(16))),iter=120000;
      const h=await hsh(p,salt,iter);
      localStorage.setItem(LK,JSON.stringify({v:1,salt,iter,hash:h,at:Date.now()}));
      localStorage.removeItem(TRYK);
      afterUnlock();
    };
    const i=el('lk1');if(i)i.focus();
  }
  function lockScreen(msg){
    const rec=lkRec();
    if(!rec){setupScreen();return}
    let until=0;try{until=+(JSON.parse(localStorage.getItem(TRYK)||'{}').until||0)}catch(e){}
    gate('<img class="bhpmark big" src="logo.svg" alt="PC"><h2>فارما كيور</h2>'
      +'<form id=lkform><input id=lk1 type=password inputmode=numeric autocomplete=current-password placeholder="كلمة السر">'
      +'<button class=add>دخول</button></form>'
      +'<p id=lkmsg class="'+(msg?'over':'hint')+'">'+(msg||'')+'</p>'
      +'<p><a href="#" id=lkforgot>نسيت كلمة السر؟</a></p>');
    const f=el('lkform'),inp=el('lk1'),box=el('lkmsg');
    if(until>Date.now()){
      inp.disabled=true;
      const tick=()=>{const s=Math.ceil((until-Date.now())/1000);if(s>0){box.textContent='محاولات كتير — استنى '+s+' ثانية';setTimeout(tick,500)}else{inp.disabled=false;box.textContent='';box.className='hint'}};
      tick();
    }else inp.focus();
    f.onsubmit=async ev=>{
      ev.preventDefault();
      if(inp.disabled)return;
      const p=inp.value;if(!p)return;
      const h=await hsh(p,rec.salt,rec.iter||120000);
      if(h===rec.hash){localStorage.removeItem(TRYK);afterUnlock();return}
      let st={n:0,until:0};try{st=JSON.parse(localStorage.getItem(TRYK)||'{}')||{n:0,until:0}}catch(e){}
      st.n=(st.n||0)+1;
      if(st.n>=5){st.until=Date.now()+30000;st.n=0;localStorage.setItem(TRYK,JSON.stringify(st));lockScreen('محاولات كتير — استنى ٣٠ ثانية');return}
      localStorage.setItem(TRYK,JSON.stringify(st));
      inp.value='';
      box.className='over';box.textContent='كلمة السر غلط (محاولة '+st.n+' من 5)';
    };
    el('lkforgot').onclick=ev=>{
      ev.preventDefault();
      if(!confirm('نسيت كلمة السر؟ الحل الوحيد إننا نمسح بيانات البرنامج المحلية على الجهاز ده ونبدأ من جديد.'))return;
      if(!confirm('تأكيد أخير: البيانات المحلية اللي مش متزامنة مع السحابة هتتفقد خلاص. تكمل؟'))return;
      ['cure.v1','cure.v1.mt','cure.v1.dirty','cure.v1.prev',LK,TRYK].forEach(k=>localStorage.removeItem(k));
      setupScreen('اتمسحت البيانات المحلية — حدد كلمة سر جديدة.');
    };
  }
  window.localChangePass=async function(){
    const a=el('lk0'),b=el('lk1'),c2=el('lk2');
    if(!a||!b||!c2)return;
    const rec=lkRec();if(!rec){alert('مفيش كلمة سر محفوظة');return}
    const cur=a.value,nw=b.value,cf=c2.value;
    if(!cur){alert('اكتب كلمة السر الحالية');return}
    const h=await hsh(cur,rec.salt,rec.iter||120000);
    if(h!==rec.hash){alert('كلمة السر الحالية غلط');return}
    const e=passErr(nw);if(e){alert(e);return}
    if(nw!==cf){alert('تأكيد كلمة السر مش مطابق');return}
    const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
    localStorage.setItem(LK,JSON.stringify({v:1,salt,iter:120000,hash:await hsh(nw,salt,120000),at:Date.now()}));
    a.value=b.value=c2.value='';
    alert('اتغيرت كلمة السر ✔');
  };
  /* أول ما الصفحة تفتح: لو مفيش كلمة سر → تحديدها، وإلا → شاشة القفل */
  if(lkRec())lockScreen();else setupScreen();
})();
