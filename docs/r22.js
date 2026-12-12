/* SalesFlow round 22: تقرير تغطية المناطق (للمكتب).
   بيجمع كل العملاء من نسخة المكتب + نسخ المناديب، وكل الزيارات والفواتير والتحصيلات،
   ويطلع لكل منطقة: عدد العملاء، كام اتزاروا في الفترة، نسبة التغطية، وكام عميل بقالهم
   أكتر من 40 يوم ما اتزاروش، والمبيعات. وكمان جدول لكل مندوب.
   كل الحسابات قراءة بس من بيانات موجودة — مفيش أي كتابة ولا تعديل. */
(function(){
 const R22={days:30,at:0,busy:false,err:'',built:null,stamp:0};
 const esc22=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const repMode22=()=>!!(window.isRep&&isRep());
 const num22=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:0});
 const d22=x=>{const t=String(x||'').slice(0,10).split('-');return t.length===3?t[2]+'/'+t[1]+'/'+t[0]:String(x||'')};
 const day22=()=>iso(new Date());
 const back22=n=>iso(new Date(Date.now()-n*864e5));
 const daysSince=(d,T)=>Math.round((new Date(String(T)+'T12:00:00')-new Date(String(d)+'T12:00:00'))/864e5);
 const normName=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
 const st=document.createElement('style');
 st.textContent='.cv22{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:10px;margin:10px 0;overflow-x:auto}'+
  '.cv22 h3{margin:0 0 8px;font-size:15px}'+
  '.cv22 table{width:100%;border-collapse:collapse;font-size:12.5px}'+
  '.cv22 th{background:#eef1f7;color:#14213d;font-weight:800;padding:7px 5px;text-align:right;white-space:nowrap}'+
  '.cv22 td{padding:7px 5px;border-bottom:1px solid #eef1f7;white-space:nowrap}'+
  '.cv22 tr:last-child td{border-bottom:0}'+
  '.cv22 .ar{font-weight:800}'+
  '.cv22 .bar{height:7px;border-radius:6px;background:#e6ebf5;overflow:hidden;min-width:60px}'+
  '.cv22 .bar i{display:block;height:100%;background:#0f9d58}'+
  '.cv22 .bar i.mid{background:#e8a33d}.cv22 .bar i.low{background:#c62828}'+
  '.cv22 .pc{font-weight:800;font-variant-numeric:tabular-nums}'+
  '.cv22 .bad{color:#c62828;font-weight:800}'+
  '.cv22 .chip{border:1px solid #cfd6e6;background:#fff;color:#14213d;border-radius:20px;padding:6px 12px;font-size:12.5px;margin:0 0 6px 6px;font-family:inherit}'+
  '.cv22 .chip.on{background:#14213d;color:#fff;border-color:#14213d}'+
  '.cv22 .b{background:#14213d;color:#fff;border:0;border-radius:8px;padding:7px 10px;font-size:12.5px;font-family:inherit}'+
  '.cv22 .b.g{background:#0f9d58}.cv22 .b.o{background:#6c7a99}'+
  '.cv22 .muted{color:#5a6478;font-size:11.5px}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined')tabs.coverage='🗺 تغطية المناطق';
 try{if(typeof REPHIDE!=='undefined')REPHIDE.coverage=1}catch(e){}
 try{if(typeof REPTABBLOCK!=='undefined')REPTABBLOCK.coverage=1}catch(e){}

 function sources(){
  const out=[];let S=null;try{S=store()}catch(e){}
  if(S)out.push({rep:'بدون مندوب',self:1,S});
  const reps=(window.r14reps&&r14reps())||[];
  for(const r of reps){
   let RS=null;try{RS=window.r14state&&r14state(r.uid)}catch(e){}
   if(RS&&((RS.accounts||[]).length||(RS.invoices||[]).length))out.push({rep:String(r.name||'مندوب'),S:RS})
  }
  return out;
 }
 function build(){
  const T=day22(),P=Number(R22.days||30),cut=back22(P),cut40=back22(40);
  const srcs=sources();
  const acc={},order=[];
  const keyOf=a=>normName(a.name)||('#'+a.id);
  for(const src of srcs){
   const S=src.S||{};
   const byId={};(S.accounts||[]).forEach(a=>{byId[a.id]=a});
   for(const a of (S.accounts||[])){
    const k=keyOf(a);let x=acc[k];
    if(!x){x=acc[k]={key:k,name:String(a.name||''),city:'',type:a.type||'',visits:[],last:null,invN:0,invV:0,paid:0,reps:{}};order.push(k)}
    if(!x.city&&a.city)x.city=String(a.city).trim();
    if(!x.type&&a.type)x.type=a.type;
   }
   for(const v of (S.visits||[])){
    const a=byId[v.account_id];if(!a)continue;
    const k=keyOf(a),x=acc[k];if(!x)continue;
    const dt=String(v.date||'').slice(0,10);if(!dt)continue;
    x.visits.push({d:dt,rep:src.rep});
    if(!x.last||dt>x.last)x.last=dt;
    if(dt>=cut)x.reps[src.rep]=(x.reps[src.rep]||0)+1;
   }
   for(const v of (S.invoices||[])){
    const a=byId[v.account_id];if(!a)continue;
    const x=acc[keyOf(a)];if(!x)continue;
    const dt=String(v.date||'').slice(0,10);
    if(dt>=cut){x.invN++;x.invV+=Number(v.total)||0}
   }
   for(const p of (S.payments||[])){
    const a=byId[p.account_id];if(!a)continue;
    const x=acc[keyOf(a)];if(!x)continue;
    const dt=String(p.date||'').slice(0,10);
    if(dt>=cut)x.paid+=Number(p.amount)||0;
   }
  }
  const areas={};
  for(const k of order){
   const x=acc[k];const area=(x.city||'من غير منطقة');
   const A=areas[area]=areas[area]||{area,clients:0,visited:0,stale:0,sales:0,invN:0,paid:0,reps:{},noVisit:[],worst:0};
   A.clients++;
   const seen=x.visits.some(v=>v.d>=cut);
   if(seen)A.visited++;
   const lastD=x.last;
   const since=lastD?daysSince(lastD,T):null;
   if(!lastD||lastD<cut40){A.stale++;A.noVisit.push({name:x.name,since})}
   if(since!=null&&since>A.worst)A.worst=since;
   A.sales+=x.invV;A.invN+=x.invN;A.paid+=x.paid;
   for(const r in x.reps)A.reps[r]=(A.reps[r]||0)+x.reps[r];
  }
  const list=Object.values(areas).map(A=>{
   A.pc=A.clients?Math.round(100*A.visited/A.clients):0;
   A.noVisit.sort((x,y)=>(y.since==null?9999:y.since)-(x.since==null?9999:x.since));
   A.repNames=Object.keys(A.reps).sort((a,b)=>A.reps[b]-A.reps[a]);
   return A;
  }).sort((a,b)=>(b.stale-a.stale)||(a.pc-b.pc));
  /* جدول المناديب */
  const reps={};
  for(const k of order){
   const x=acc[k];
   for(const v of x.visits){if(v.d<cut)continue;const R=reps[v.rep]=reps[v.rep]||{rep:v.rep,visits:0,clients:{},sales:0};R.visits++;R.clients[x.key]=1}
  }
  for(const src of srcs){
   const S=src.S||{};const byId={};(S.accounts||[]).forEach(a=>{byId[a.id]=a});
   for(const v of (S.invoices||[])){
    const dt=String(v.date||'').slice(0,10);if(dt<cut)continue;
    const a=byId[v.account_id];if(!a)continue;
    const R=reps[src.rep]=reps[src.rep]||{rep:src.rep,visits:0,clients:{},sales:0};
    R.sales+=Number(v.total)||0;
   }
  }
  const repList=Object.values(reps).map(R=>({rep:R.rep,visits:R.visits,clients:Object.keys(R.clients).length,sales:R.sales}))
   .sort((a,b)=>b.visits-a.visits);
  const tot={clients:0,visited:0,stale:0,sales:0,invN:0,paid:0};
  for(const A of list){tot.clients+=A.clients;tot.visited+=A.visited;tot.stale+=A.stale;tot.sales+=A.sales;tot.invN+=A.invN;tot.paid+=A.paid}
  const neglected=[];
  for(const k of order){const x=acc[k];const since=x.last?daysSince(x.last,T):null;
   if(!x.last||x.last<cut40)neglected.push({name:x.name,city:x.city||'من غير منطقة',since,last:x.last})}
  neglected.sort((a,b)=>(b.since==null?9999:b.since)-(a.since==null?9999:a.since));
  return {T,P,list,repList,tot,neglected,srcs:srcs.length,accounts:order.length};
 }
 function ensureFeed(){
  if(!window.r14pull||R22.pulling)return;
  if(window.r14reps&&r14reps().length)return;
  R22.pulling=true;
  Promise.resolve(r14pull()).then(()=>{R22.pulling=false;R22.built=null;R22.at=0;
   try{if(typeof cur!=='undefined'&&cur==='coverage')render()}catch(e){}}).catch(()=>{R22.pulling=false});
 }
 function load(){R22.at=Date.now();ensureFeed();
  try{R22.built=build()}catch(e){R22.err='مش قادر أحسب التقرير: '+(e&&e.message?e.message:e)}
 }
 window.t22days=n=>{R22.days=Number(n)||30;R22.built=null;try{render()}catch(e){}};
 window.t22csv=()=>{
  const B=R22.built||build();
  const rows=[['المنطقة','عدد العملاء','اتزاروا في '+B.P+' يوم','نسبة التغطية %','ما اتزاروش 40 يوم','مبيعات الفترة','فواتير','تحصيل','أكبر غياب (يوم)','المناديب']];
  for(const A of B.list)rows.push([A.area,A.clients,A.visited,A.pc,A.stale,A.sales,A.invN,A.paid,A.worst,A.repNames.join(' / ')]);
  rows.push([]);rows.push(['المناديب']);
  rows.push(['المندوب','زيارات','عملاء','مبيعات']);
  for(const R of B.repList)rows.push([R.rep,R.visits,R.clients,R.sales]);
  try{dlCsv('تغطية-المناطق-'+B.T+'.csv',rows)}catch(e){alert('التصدير مش شغال هنا')}
 };
 V.coverage=function(){
  if(repMode22())return '<p class=hint>التقرير ده للمكتب.</p>';
  const reps=(window.r14reps&&r14reps())||[];
  if(!R22.built||Date.now()-R22.at>60000)load();
  const B=R22.built;
  let h='<h3>🗺 تغطية المناطق</h3>';
  if(R22.err)return h+'<div class=panel><p class=over>'+esc22(R22.err)+'</p><button class="cv22 b" onclick="t22reload()">جرّب تاني</button></div>';
  if(!B)return h+'<p class=hint>جاري الحساب...</p>';
  h+='<div class=cv22>'+
   [30,60,90].map(n=>'<button class="chip '+(Number(R22.days)===n?'on':'')+'" onclick="t22days('+n+')">آخر '+n+' يوم</button>').join('')+
   '<button class="chip" onclick="t22reload()">🔄 تحديث</button>'+
   '<button class="chip" onclick="t22csv()">⬇ Excel/CSV</button>'+
   '<button class="chip" onclick="window.print()">🖨 طباعة</button>'+
   '<div class="muted" style="margin-top:6px">الفترة: آخر '+B.P+' يوم (من '+d22(back22(B.P))+' لـ '+d22(B.T)+'). '+
   'بيانات '+B.srcs+' مصدر (المكتب + نسخ المناديب) · '+num22(B.accounts)+' عميل.</div></div>';
  const pcTot=B.tot.clients?Math.round(100*B.tot.visited/B.tot.clients):0;
  h+='<div class=cards>'+
   '<div class=card>المناطق<b>'+B.list.length+'</b></div>'+
   '<div class=card>تغطية الفترة<b>'+pcTot+'%</b><small>'+num22(B.tot.visited)+' من '+num22(B.tot.clients)+' عميل</small></div>'+
   '<div class=card>محتاجين زيارة<b class="'+(B.tot.stale?'over':'')+'">'+num22(B.tot.stale)+'</b><small>أكتر من 40 يوم</small></div>'+
   '<div class=card>مبيعات الفترة<b>'+num22(B.tot.sales)+'</b></div>'+
   '</div>';
  if(!reps.length)h+='<p class=hint>مفيش مناديب متسجلين — التقرير على بيانات المكتب بس.</p>';
  h+='<div class=cv22><h3>حسب المنطقة</h3><table><tr><th>المنطقة</th><th>عملاء</th><th>اتزاروا</th><th>تغطية</th><th>محتاج زيارة</th><th>مبيعات</th><th>أكبر غياب</th><th>المناديب</th></tr>';
  h+=B.list.map(A=>{const cls=A.pc>=70?'':(A.pc>=40?'mid':'low');
   return '<tr><td class=ar>'+esc22(A.area)+'</td><td>'+num22(A.clients)+'</td><td>'+num22(A.visited)+'</td>'+
    '<td><div class=pc>'+A.pc+'%</div><div class=bar><i class="'+cls+'" style="width:'+Math.min(A.pc,100)+'%"></i></div></td>'+
    '<td class="'+(A.stale?'bad':'')+'">'+num22(A.stale)+'</td>'+
    '<td>'+num22(A.sales)+'</td><td>'+(A.worst?num22(A.worst)+' يوم':'—')+'</td>'+
    '<td>'+esc22(A.repNames.join(' · ')||'—')+'</td></tr>'}).join('')||'<tr><td colspan=8>مفيش بيانات لسه</td></tr>';
  h+='</table><div class="muted" style="margin-top:8px">التغطية = عميل اتزار مرة على الأقل في الفترة ÷ كل عملاء المنطقة. «محتاج زيارة» = بقاله أكتر من 40 يوم ما اتزارش أو ما اتزارش خالص.</div></div>';
  if(B.repList.length){
   h+='<div class=cv22><h3>حسب المندوب</h3><table><tr><th>المندوب</th><th>زيارات</th><th>عملاء زارهم</th><th>مبيعات</th></tr>'+
    B.repList.map(R=>'<tr><td class=ar>'+esc22(R.rep)+'</td><td>'+num22(R.visits)+'</td><td>'+num22(R.clients)+'</td><td>'+num22(R.sales)+'</td></tr>').join('')+'</table></div>';
  }
  if(B.neglected.length){
   h+='<div class=cv22><h3>أول '+Math.min(B.neglected.length,15)+' محتاجين زيارة</h3><table><tr><th>العميل</th><th>المنطقة</th><th>آخر زيارة</th></tr>'+
    B.neglected.slice(0,15).map(x=>'<tr><td class=ar>'+esc22(x.name)+'</td><td>'+esc22(x.city)+'</td>'+
     '<td>'+(x.last?d22(x.last)+' <span class="bad">('+num22(x.since)+' يوم)</span>':'<span class=bad>ما اتزارش خالص</span>')+'</td></tr>').join('')+'</table></div>';
  }
  return h;
 };
 window.t22reload=()=>{R22.built=null;R22.at=0;if(window.r14pull)try{r14pull()}catch(e){}try{render()}catch(e){}};
})();
