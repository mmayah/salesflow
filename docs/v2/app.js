/* ===================== SalesFlow v2 =====================
   نسخة نضيفة على الأساس: مناطق + عملاء + منتجات بيانات رئيسية ثابتة،
   والمناديب بيتغيروا. الفواتير والتحصيلات والزيارات والتارجت والخطة
   بتتبني على الأساس ده. الأدمن يشوف كل حاجة، المندوب يشوف شغله بس. */
const $=s=>document.querySelector(s);
const KEY2='salesflow.v2';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const iso=d=>d.toISOString().slice(0,10);
const TODAY=()=>iso(new Date());
const fdate=d=>{const t=String(d||'').split('-');return t.length===3?t[2]+'/'+t[1]+'/'+t[0]:(d||'')};
const addDays=(ds,k)=>{const d=new Date(String(ds)+'T12:00:00');d.setDate(d.getDate()+(+k||0));return d.toISOString().slice(0,10)};
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const n=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:2});
const r2=x=>+(+x).toFixed(2);
const nid=(s,k)=>(s._id[k]=(s._id[k]||0)+1);
const dstr=k=>k===1?'يوم':k===2?'يومين':(k>=3&&k<=10)?k+' أيام':k+' يوم';
const normNm=s=>String(s||'').trim().replace(/\s+/g,' ').replace(/[أإآ]/g,'ا');
const bar=p=>p==null?'-':`<div class=bar><i class="${p<50?'low':p<80?'mid':''}" style="width:${Math.min(p,100)}%"></i></div> ${p}%`;
const mapUrl=(la,ln)=>'https://www.google.com/maps?q='+la+','+ln;
function waPhone(p){let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.indexOf('00')===0)d=d.slice(2);if(d[0]==='0')d='20'+d.slice(1);else if(d.length===10&&d[0]==='1')d='20'+d;return d}
function shareText(t){if(navigator.share){navigator.share({text:t}).catch(()=>{window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')})}else window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank')}
const GOVC=[["القاهرة",[["القاهرة 1",["القاهرة 1"]],["القاهرة 2",["القاهرة 2"]],["القاهرة 3",["القاهرة 3"]]]],["الجيزة",[["الجيزة 1",["البدرشين","الصف","أطفيح"]],["الجيزة 2",["العياط","أبو النمرس"]],["الجيزة 3",["منشأة القناطر","أوسيم","كرداسة"]]]],["الإسكندرية",[["الإسكندرية 1",["الإسكندرية (المدينة)"]],["الإسكندرية 2",["برج العرب"]]]],["القليوبية",[["القليوبية 1",["بنها","قليوب","طوخ","كفر شكر"]],["القليوبية 2",["القناطر الخيرية","الخانكة","شبين القناطر"]]]],["البحيرة",[["البحيرة 1",["دمنهور","كفر الدوار","رشيد","إدكو","المحمودية","الرحمانية","أبو المطامير"]],["البحيرة 2",["أبو حمص","الدلنجات","إيتاي البارود","حوش عيسى","شبراخيت","كوم حمادة","بدر","وادي النطرون"]]]],["دمياط",[["دمياط",["دمياط","فارسكور","كفر سعد","الزرقا","كفر البطيخ"]]]],["الدقهلية",[["الدقهلية 1",["المنصورة","طلخا","ميت غمر","دكرنس","أجا","منية النصر","السنبلاوين","بني عبيد"]],["الدقهلية 2",["المنزلة","تمي الأمديد","الجمالية","شربين","المطرية","بلقاس","ميت سلسيل","محلة دمنة","نبروه"]]]],["كفر الشيخ",[["كفر الشيخ 1",["كفر الشيخ","دسوق","فوه","مطوبس","البرلس"]],["كفر الشيخ 2",["الحامول","بيلا","الرياض","سيدي سالم","قلين"]]]],["الغربية",[["الغربية 1",["طنطا","المحلة الكبرى","كفر الزيات","بسيون"]],["الغربية 2",["زفتى","السنطة","قطور","سمنود"]]]],["المنوفية",[["المنوفية 1",["تلا","شبين الكوم","قويسنا","الشهداء","بركة السبع"]],["المنوفية 2",["أشمون","منوف","الباجور","السادات"]]]],["الشرقية",[["الشرقية 1",["الزقازيق","منيا القمح","بلبيس","مشتول السوق","أبو حماد","ههيا","أبو كبير"]],["الشرقية 2",["فاقوس","الإبراهيمية","ديرب نجم","كفر صقر","أولاد صقر","الحسينية","صان الحجر","منشأة أبو عمر"]]]],["الإسماعيلية",[["الإسماعيلية",["الإسماعيلية","فايد","القنطرة شرق","القنطرة غرب","التل الكبير","أبو صوير","القصاصين"]]]],["بني سويف",[["بني سويف 1",["بني سويف","الواسطى","ناصر","إهناسيا"]],["بني سويف 2",["ببا","سمسطا","الفشن"]]]],["الفيوم",[["الفيوم 1",["الفيوم","طامية","سنورس","إطسا"]],["الفيوم 2",["إبشواي","يوسف الصديق","الشواشنة","سنهور القبلية"]]]],["المنيا",[["المنيا 1",["المنيا","العدوة","مغاغة","بني مزار","مطاي"]],["المنيا 2",["سمالوط","أبو قرقاص","ملوي","دير مواس"]]]],["أسيوط",[["أسيوط 1",["أسيوط","ديروط","منفلوط","القوصية","أبنوب","أبو تيج"]],["أسيوط 2",["الغنايم","ساحل سليم","البداري","صدفا","الفتح"]]]],["سوهاج",[["سوهاج 1",["سوهاج","أخميم","البلينا","المراغة","المنشأة","دار السلام"]],["سوهاج 2",["جرجا","جهينة","ساقلته","طما","طهطا","العسيرات","جزيرة شندويل"]]]],["قنا",[["قنا 1",["قنا","أبو تشت","نجع حمادي","دشنا"]],["قنا 2",["الوقف","قفط","نقادة","قوص","فرشوط"]]]],["الأقصر",[["الأقصر",["الزينية","البياضية","الطود","القرنة","أرمنت","إسنا"]]]],["أسوان",[["أسوان",["أسوان","دراو","كوم أمبو","نصر النوبة","إدفو"]]]],["الوادي الجديد",[["الوادي الجديد",["باريس","الداخلة","الفرافرة","بلاط"]]]],["بورسعيد",[["بورسعيد",["بورسعيد"]]]],["السويس",[["السويس",["السويس"]]]],["مطروح",[["مطروح",["مرسى مطروح"]]]],["البحر الأحمر",[["البحر الأحمر",["الغردقة"]]]],["شمال سيناء",[["شمال سيناء",["العريش"]]]],["جنوب سيناء",[["جنوب سيناء",["شرم الشيخ"]]]]];
const TY={doctor:'دكتور',hospital:'مستشفى',center:'مركز طبي',clinic:'عيادة',pharmacy:'صيدلية',drugstore:'مخزن أدوية'};
/* الجهات اللي بتشتري فعلاً (الفاتورة والتحصيل عليهم). الدكتور للمتابعة والزيارة بس */
const BUYS=['hospital','center','clinic','pharmacy','drugstore'];
const isBuyer=a=>!a||!a.type||BUYS.includes(a.type);
const tyB=a=>a&&TY[a.type]?'<small class=hint>'+TY[a.type]+'</small> ':'';
const affNm=(s,a)=>{const h=a&&a.aff_id?(s.customers||[]).find(x=>x.id===a.aff_id):null;return h?'<small class=hint>· تابع: '+esc(h.name)+'</small> ':''};
const PURP={visit:'زيارة دورية',follow:'متابعة',offer:'عرض سعر',collect:'تحصيل',complain:'شكوى',other:'أخرى'};
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const DAYORD=[6,0,1,2,3,4,5]; /* السبت أول يوم */
/* ---------- state ---------- */
function emptyState(){return{_id:{},govs:[],zones:[],areas:[],customers:[],products:[],reps:[],invoices:[],payments:[],visits:[],targets:[],plans:[],delreqs:[],cfg:{company_ar:'',company_en:'',cr:'',tax:'',address:'',dist:'',invno:1,terms:30,ownername:'محمد',repname:'',logo:'',freq:{A:4,B:2,C:1}}}}
/* الهيكل: محافظة <- منطقة <- مركز (المراكز الرسمية 174 من قائمة مراكز مصر/ويكيبيديا + مركز بنفس الاسم للمحافظات غير المقسمة) */
function seedStruct(s){if(s.govs&&s.govs.length)return;
 if(!s.govs)s.govs=[];if(!s.zones)s.zones=[];if(!s.areas)s.areas=[];
 GOVC.forEach(g=>{const gv={id:nid(s,'govs'),name:g[0],order:s.govs.length+1};s.govs.push(gv);
  g[1].forEach(z=>{const zn={id:nid(s,'zones'),gov_id:gv.id,name:z[0],order:s.zones.length+1,target:0};s.zones.push(zn);
   z[1].forEach(cn=>s.areas.push({id:nid(s,'areas'),zone_id:zn.id,name:cn,order:s.areas.length+1}))})})}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY2))}catch(e){}
 if(!s){s=emptyState();seedStruct(s);localStorage.setItem(KEY2,JSON.stringify(s))}
 for(const t of['govs','zones','areas','customers','products','reps','invoices','payments','visits','targets','plans','delreqs'])if(!s[t])s[t]=[];
 if(!s._id)s._id={};if(!s.cfg)s.cfg=emptyState().cfg;
 return s}
const save=s=>{localStorage.setItem(KEY2,JSON.stringify(s));localStorage.setItem('salesflow.v2.mt',String(Date.now()));localStorage.setItem('salesflow.v2.dirty','1');if(window.cloudPush)cloudPush()};
/* ---------- roles ---------- */
const isRep=()=>!!(window.cloudIsAdmin&&!cloudIsAdmin());
const isAdmin=()=>!!(window.cloudIsAdmin&&cloudIsAdmin());
/* ---------- master data ---------- */
function masterOf(){const s=store();return{govs:s.govs,zones:s.zones,areas:s.areas,products:s.products,reps:s.reps,cfg:s.cfg}}
function areasSorted(s){return(s.areas||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0)||a.id-b.id)}
function myRepRow(s){if(!isRep())return null;const uid=window.cloudMyUid?cloudMyUid():'';let r=(s.reps||[]).find(x=>x.uid&&x.uid===uid);if(!r)r=(s.reps||[])[0];return r||null}
function myAreas(s){const r=myRepRow(s);if(!r)return areasSorted(s);const ids=r.zones||[];return areasSorted(s).filter(a=>ids.includes(a.zone_id))}
/* ---------- ledger (كشف حساب) ---------- */
/* تصنيف العملاء وتكرار الزيارة (منطق CRM الأدوية: A أسبوعي، B كل أسبوعين، C شهري) */
const CLS_ORD={A:1,B:2,C:3};
function freqOf(S,cls){const f=(S.cfg&&S.cfg.freq)||{};const v=+f[cls];return v>0?v:({A:4,B:2,C:1})[cls]||2}
function clsBadge(a){const c=['A','B','C'].includes(a.cls)?a.cls:'B';return '<span class="clsb cls'+c+'">'+c+'</span>'}
function ledger(S,accId){const invs=(S.invoices||[]).filter(v=>v.customer_id==accId).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const pays=(S.payments||[]).filter(p=>p.customer_id==accId);
 const paidT=pays.reduce((a,p)=>a+p.amount,0);let credit=paidT;
 const rows=invs.map(v=>{const due=addDays(v.date,v.terms!=null?v.terms:(S.cfg.terms!=null?S.cfg.terms:30));const pd=Math.min(credit,v.total);credit-=pd;return{v,due,paid:r2(pd),rem:r2(v.total-pd)}});
 const owed=invs.reduce((a,v)=>a+v.total,0),T0=TODAY();
 return{rows,owed:r2(owed),paid:r2(paidT),balance:r2(owed-paidT),overdue:rows.filter(r=>r.rem>0.005&&r.due<T0),pays,invs}}
/* ---------- migration: old state -> v2 ---------- */
function migrateState(S,ctx){ctx=ctx||{};const out=emptyState();
 /* الهيكل: محافظة <- منطقة <- مركز. نسخة الأدمن (master) مرجع المناديب، وإلا الهيكل الرسمي الكامل */
 if(ctx.master&&ctx.master.areas&&ctx.master.areas.length){
  out.govs=JSON.parse(JSON.stringify(ctx.master.govs||[]));
  out.zones=JSON.parse(JSON.stringify(ctx.master.zones||[]));
  out.areas=ctx.master.areas.map((a,i)=>({id:a.id,zone_id:a.zone_id||null,name:a.name,order:a.order||i+1}));
 }else seedStruct(out);
 out._id.govs=Math.max(0,...out.govs.map(g=>g.id),0);
 out._id.zones=Math.max(0,...out.zones.map(z=>z.id),0);
 out._id.areas=Math.max(0,...out.areas.map(a=>a.id),0);
 const areaByName={};out.areas.forEach(a=>{areaByName[normNm(a.name)]=a.id});
 const zoneByName={};out.zones.forEach(z=>{zoneByName[normNm(z.name)]=z.id});
 const govByName={};out.govs.forEach(g=>{govByName[normNm(g.name)]=g.id});
 const zoneOfArea={};out.areas.forEach(a=>{zoneOfArea[a.id]=a.zone_id});
 const centersInZone=zid=>out.areas.filter(a=>a.zone_id===zid);
 /* المناطق القديمة (منطقة مرقمة زي "المنوفية 1" أو اسم مركز) بتتحول لمنطقة/مركز من الهيكل الجديد */
 const oldAreaMap={};
 (S.areas||[]).forEach(oa=>{const nm=normNm(oa.name);const base=normNm(String(oa.name).replace(/\s+\d+$/,''));
  if(zoneByName[nm]!=null)oldAreaMap[oa.id]={zone:zoneByName[nm]};
  else if(areaByName[nm]!=null)oldAreaMap[oa.id]={center:areaByName[nm]};
  else if(zoneByName[base]!=null)oldAreaMap[oa.id]={zone:zoneByName[base]};
  else if(govByName[base]!=null){const gz=out.zones.filter(z=>z.gov_id===govByName[base]);if(gz.length===1)oldAreaMap[oa.id]={zone:gz[0].id};else oldAreaMap[oa.id]={gov:govByName[base]}}
  else oldAreaMap[oa.id]=null});
 const mapOldAreaToCenter=(oaId,city)=>{const m=oldAreaMap[oaId];const cnm=normNm(city);
  if(m&&m.center)return m.center;
  if(m&&m.zone&&cnm){const c=centersInZone(m.zone).find(a=>normNm(a.name)===cnm);if(c)return c.id}
  if(m&&m.gov&&cnm){const c=out.areas.find(a=>{const z=out.zones.find(z2=>z2.id===a.zone_id);return z&&z.gov_id===m.gov&&normNm(a.name)===cnm});if(c)return c.id}
  if(cnm&&areaByName[cnm]!=null)return areaByName[cnm];
  return null};
 /* المنتجات: نفس الأرقام عشان الفواتير تفضل سليمة */
 const srcProds=ctx.master&&ctx.master.products&&ctx.master.products.length?ctx.master.products:(S.products||[]);
 out.products=srcProds.map(p=>({id:p.id,name:p.name,price:+p.price||0,discount:+(p.discount||0)}));
 out._id.products=Math.max(0,...out.products.map(p=>p.id));
 out._id.areas=Math.max(0,...out.areas.map(a=>a.id));
 /* مدن قديمة مش ليها منطقة: نعملها منطقة عشان العملاء مايبقوش تائهين */
 const ensureArea=nm=>{if(!nm||!String(nm).trim())return null;const k=normNm(nm);if(areaByName[k])return areaByName[k];
  const a={id:++out._id.areas,name:String(nm).trim(),order:out.areas.length+1,target:0};out.areas.push(a);areaByName[k]=a.id;return a.id};
 (S.reps||[]).forEach(or=>ensureArea(or.region));
 (S.accounts||[]).forEach(a=>{if(!(a.area_id&&out.areas.some(x=>x.id===a.area_id)))ensureArea(a.city)});
 /* المناديب: من قائمة الفريق (uid + اسم). اللي مش في الفريق يتسجل بالاسم من غير دخول */
 const team=ctx.teamReps||[];const oldReps=S.reps||[];const repMap={};
 team.forEach((t,i)=>{const row={id:i+1,uid:t.uid,name:t.name,zones:[],active:true};out.reps.push(row)});
 oldReps.forEach(or=>{const m=out.reps.find(r=>normNm(r.name)===normNm(or.name));
  if(m)repMap[or.id]=m.id;else{const row={id:out.reps.length+1,uid:'',name:or.name,zones:[],active:false};out.reps.push(row);repMap[or.id]=row.id}});
 /* مناطق المندوب القديمة تتحول لمناطق (zones): من قائمة مناطقه أو من اسمه/ريجيون */
 (S.reps||[]).forEach(or=>{const v=repMap[or.id];if(!v)return;const row=out.reps.find(r=>r.id===v);if(!row)return;
  const zs=new Set(row.zones||[]);
  (or.areas||[]).forEach(oa=>{const m=oldAreaMap[oa];if(m&&m.zone)zs.add(m.zone);else if(m&&m.center){const zid=zoneOfArea[m.center];if(zid)zs.add(zid)}});
  const rg=normNm(or.region);
  if(rg){if(zoneByName[rg]!=null)zs.add(zoneByName[rg]);
   else if(areaByName[rg]!=null){const zid=zoneOfArea[areaByName[rg]];if(zid)zs.add(zid)}
   else if(govByName[rg]!=null)out.zones.filter(z=>z.gov_id===govByName[rg]).forEach(z=>zs.add(z.id))}
  row.zones=[...zs]});
 out._id.reps=out.reps.length;
 /* المندوب صاحب النسخة (لو دي نسخة مندوب): كل شغله يتنسب له */
 let selfRepId=null;
 if(!ctx.isAdmin&&ctx.selfUid){const me=out.reps.find(r=>r.uid===ctx.selfUid)||out.reps.find(r=>normNm(r.name)===normNm((S.cfg||{}).repname));if(me)selfRepId=me.id}
 const mapRep=oldId=>selfRepId!=null?selfRepId:(repMap[oldId]!=null?repMap[oldId]:null);
 /* العملاء */
 out.customers=(S.accounts||[]).map(a=>{let aid=mapOldAreaToCenter(a.area_id,a.city);
  return{id:a.id,area_id:aid,name:a.name,type:TY[a.type]?a.type:'pharmacy',aff_id:a.aff_id||null,cls:['A','B','C'].includes(a.cls)?a.cls:'B',contact:a.contact||'',phone:a.phone||'',notes:a.notes||'',discount:+(a.discount||0),lat:a.lat||null,lng:a.lng||null,rep_id:mapRep(a.rep_id)}});
 out._id.customers=Math.max(0,...out.customers.map(a=>a.id),0);
 /* الفواتير */
 const accOk=id=>out.customers.some(a=>a.id===id);
 out.invoices=(S.invoices||[]).filter(v=>accOk(v.account_id)).map(v=>{const rid=mapRep(v.rep_id);const rr=out.reps.find(r=>r.id===rid);
  return{id:v.id,number:v.number,date:v.date,at:v.at||'',customer_id:v.account_id,rep_id:rid,rep_name:rr?rr.name:'',dist:v.dist||'',terms:v.terms!=null?v.terms:null,discount:+(v.discount||0),subtotal:+v.subtotal||0,total:+v.total||0,note:v.note||'',tr:v.tr?1:0,items:(v.items||[]).map(it=>({product_id:it.product_id,qty:+it.qty||0,price:+it.price||0,expiry:it.expiry||'',batch:it.batch||'',total:+it.total||0}))}});
 out._id.invoices=Math.max(0,...out.invoices.map(v=>v.id),0);
 /* التحصيلات + مرتجعات العملاء كتحصيل بملاحظة "مرتجع" */
 out.payments=(S.payments||[]).filter(p=>accOk(p.account_id)).map(p=>{const rid=mapRep(p.rep_id);const rr=out.reps.find(r=>r.id===rid);
  return{id:p.id,date:p.date,customer_id:p.account_id,amount:+p.amount||0,note:p.note||'',rep_id:rid,rep_name:rr?rr.name:''}});
 let pid=out._id.payments=Math.max(0,...out.payments.map(p=>p.id),0);
 (S.returns||[]).filter(r=>r.type==='customer'&&accOk(r.account_id)).forEach(r0=>{const rid=mapRep(null);const rr=out.reps.find(r=>r.id===rid);
  out.payments.push({id:++pid,date:r0.date,customer_id:r0.account_id,amount:+r0.amount||0,note:'مرتجع',rep_id:rid,rep_name:rr?rr.name:''})});
 out._id.payments=pid;
 /* الزيارات + المتابعات */
 out.visits=(S.visits||[]).filter(v=>accOk(v.account_id)).map(v=>{const rid=mapRep(v.rep_id);return{id:v.id,date:v.date||TODAY(),customer_id:v.account_id,rep_id:rid,purpose:v.purpose||'visit',note:v.note||'',samples:v.samples||'',next:v.next||'',done:v.done?1:0,at:v.at||'',lat:v.lat||null,lng:v.lng||null,acc:v.acc||0,time:v.time||''}});
 let vid=out._id.visits=Math.max(0,...out.visits.map(v=>v.id),0);
 (S.followups||[]).filter(f=>accOk(f.account_id)).forEach(f=>{const rid=mapRep(f.rep_id);
  out.visits.push({id:++vid,date:f.due||TODAY(),customer_id:f.account_id,rep_id:rid,purpose:'follow',note:f.note||'',next:f.done?'':(f.due||''),done:f.done?1:0,at:'',lat:null,lng:null,acc:0,time:''})});
 out._id.visits=vid;
 /* التارجت: تجميع تارجت المنتجات القديم لمبلغ شهري لكل مندوب */
 const tmap={};
 (S.targets||[]).forEach(t=>{const rid=mapRep(t.rep_id);if(rid==null)return;const p=(S.products||[]).find(p=>p.id===t.product_id);const val=(t.units||0)*(p?p.price*(1-(p.discount||0)/100):0);
  const k=rid+'|'+t.month;tmap[k]=(tmap[k]||{rep_id:rid,month:t.month,amount:0});tmap[k].amount=r2(tmap[k].amount+val)});
 out.targets=Object.values(tmap).filter(t=>t.amount>0).map((t,i)=>({id:i+1,rep_id:t.rep_id,month:t.month,amount:t.amount}));
 out._id.targets=out.targets.length;
 /* طلبات الحذف المستنية */
 out.delreqs=(S.delreqs||[]).filter(q=>q.status==='pending').map((q,i)=>({id:i+1,customer_id:q.account_id&&accOk(q.account_id)?q.account_id:null,name:q.name||'',reason:q.reason||'',rep_name:'',at:q.at||'',status:'pending'}));
 out._id.delreqs=out.delreqs.length;
 /* الإعدادات */
 const c=S.cfg||{};Object.assign(out.cfg,{company_ar:c.company_ar||'',company_en:c.company_en||'',cr:c.cr||'',tax:c.tax||'',address:c.address||'',dist:c.dist||'',terms:c.terms!=null?c.terms:30,ownername:c.ownername||'محمد',repname:c.repname||'',logo:c.logo||'',freq:(c.freq&&+c.freq.A>0)?{A:+c.freq.A,B:+c.freq.B||2,C:+c.freq.C||1}:{A:4,B:2,C:1}});
 out.cfg.invno=Math.max(+c.invno||1,1+Math.max(0,...out.invoices.map(v=>+v.number||0)));
 if(ctx.master&&ctx.master.cfg)out.cfg=Object.assign({},ctx.master.cfg,{repname:out.cfg.repname});
 return out}
/* ---------- nav / render ---------- */
const TABS_ADMIN={dash:'المناطق',hub:'المنتجات',accounts:'الجهات',invoices:'الفواتير',payments:'التحصيل',visits:'الزيارات',late:'اتأخر عليهم',statement:'كشف حساب',team:'المناديب',targets:'التارجت',plans:'الخطط',report:'التقرير',settings:'الإعدادات'};
const NAV_ADMIN=[['الرئيسية',['dash']],['الأساس',['hub','accounts']],['الشغل',['invoices','payments','visits','statement','late']],['الفريق',['team','targets','plans','report']],['النظام',['settings']]];
const TABS_REP={home:'شغل النهاردة',invoices:'فاتورة',payments:'تحصيل',visits:'الزيارات',accounts:'عملائي',statement:'كشف حساب',late:'اتأخر عليهم',plans:'خطتي',settings:'الإعدادات'};
const NAV_REP_MAIN=['home','invoices','payments','visits','accounts'];
const NAV_REP_MENU=['statement','late','plans','settings'];
let cur='',month=TODAY().slice(0,7),draft=null,stmtAcc=null,menuOpen=false,WHO=null;
function tabs(){return isRep()?TABS_REP:TABS_ADMIN}
function nav(){const t=tabs();if(!(cur in t)&&cur.indexOf('inv-')!==0)cur=isRep()?'home':'dash';
 if(isRep()){
  $('#nav').innerHTML=NAV_REP_MAIN.map(k=>`<button class="${k==cur||(k==='invoices'&&cur.indexOf('inv-')===0)?'on':''}" onclick="go('${k}')">${t[k]}</button>`).join('')
   +`<button class="${NAV_REP_MENU.includes(cur)?'on':''}" onclick="t13menu()">☰</button>`
   +(menuOpen?`<div class="panel" style="position:absolute;top:52px;left:6px;z-index:9;background:#fff;border:1px solid #d5dbe8;border-radius:10px;padding:6px;display:grid;gap:4px">`
    +NAV_REP_MENU.map(k=>`<button class="add sm ${k==cur?'':'grey'}" onclick="menuOpen=false;go('${k}')">${t[k]}</button>`).join('')+'</div>':'');
 }else{
  $('#nav').innerHTML=NAV_ADMIN.map(g=>`<div class=ngroup><span class=nlabel>${g[0]}</span>${g[1].map(k=>`<button class="${k==cur||(k==='invoices'&&cur.indexOf('inv-')===0)?'on':''}" onclick="go('${k}')">${t[k]}</button>`).join('')}</div>`).join('');
 }}
window.t13menu=()=>{menuOpen=!menuOpen;nav()};
window.go=k=>{menuOpen=false;cur=k;try{location.hash=k}catch(e){}render()};
window.render=async()=>{nav();$('#app').innerHTML=cur.indexOf('inv-')===0?V.inv(cur.slice(4)):await V[cur]();window.scrollTo(0,0)};
/* ---------- team feed cache (admin) ---------- */
const FEED={reps:[],data:{},at:0,busy:null};
async function feed(force){if(!isAdmin()||!window.cloudTeamFeed)return{reps:[],data:{}};
 if(!force&&FEED.at)return FEED;
 if(!FEED.busy)FEED.busy=cloudTeamFeed().then(f=>{FEED.reps=(f&&f.reps)||[];FEED.data=(f&&f.data)||{};FEED.at=Date.now();FEED.busy=null;return FEED}).catch(e=>{FEED.busy=null;return FEED});
 return FEED.busy}
window.refreshFeed=async()=>{await feed(true);render()};
/* كل العملاء مدموجين (نسختي + نسخ المناديب) — كل صف معاه مالكه */
function allCustomers(){const s=store();const out=(s.customers||[]).map(a=>({a,uid:'',owner:'أنا',S:s}));
 (FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];if(!S)return;(S.customers||[]).forEach(a=>out.push({a,uid:r.uid,owner:r.name||'مندوب',S}))});
 return out}
function repName(s,id){const r=(s.reps||[]).find(r=>r.id==id);return r?r.name:'-'}
/* ---------- V: views ---------- */
const V={};
/* ===== المندوب: شغل النهاردة ===== */
V.home=async function(){const s=store(),T=TODAY(),m0=T.slice(0,7);
 const me=myRepRow(s),myCids=new Set((s.customers||[]).map(a=>a.id));
 const mySales=(s.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).reduce((t,v)=>t+v.total,0);
 const myPays=(s.payments||[]).filter(p=>String(p.date).slice(0,7)===m0).reduce((t,p)=>t+p.amount,0);
 const tgt=me?(s.targets||[]).find(t=>t.rep_id===me.id&&t.month===m0):null;
 let h='<div class=wlcm>👋 أهلاً '+(WHO&&WHO.name?esc(WHO.name):'بيك')+' <small>· شغل النهاردة — '+fdate(T)+'</small></div>';
 h+='<div class=t13sec><h3>📊 شغلك الشهر ده</h3><p>مبيعاتك: <b>'+n(Math.round(mySales))+'</b> جنيه · تحصيلاتك: <b>'+n(Math.round(myPays))+'</b> جنيه</p>';
 if(tgt){const pct=tgt.amount?Math.round(100*mySales/tgt.amount):null;
  h+='<p>🎯 تارجتك: <b>'+n(tgt.amount)+'</b> جنيه — إنجازك <b>'+(pct==null?'-':pct+'%')+'</b></p>'+(pct!=null?bar(pct):'')}
 else h+='<p class=hint>الأدمن لسه محددش تارجت للشهر ده — أول ما يحدده هيظهر هنا.</p>';
 h+='</div>';
 h+='<button class="add t13big" onclick="newInvoice()">🧾 فاتورة جديدة</button>';
 /* خطة النهاردة */
 const wd=new Date().getDay();
 const plan=(s.plans||[]).filter(p=>p.weekday===wd&&(!me||p.rep_id==null||p.rep_id===me.id)).sort((a,b)=>(a.order||0)-(b.order||0));
 const planAreas=plan.map(p=>(s.areas||[]).find(a=>a.id===p.area_id)).filter(Boolean);
 h+='<div class=t13sec><h3>🗺 خطة النهاردة ('+DAYS[wd]+')</h3>';
 if(planAreas.length){planAreas.forEach(ar=>{const cs=(s.customers||[]).filter(a=>a.area_id===ar.id);
   h+='<h3 style="font-size:14px;margin:8px 0 2px">📍 '+esc(ar.name)+' ('+cs.length+')</h3>';
   h+=cs.map(a=>{let bal=0;try{bal=ledger(s,a.id).balance}catch(e){}
    return '<div class=t13row><span class=g><b>'+esc(a.name)+'</b> <small>'+esc(TY[a.type]||a.type||'')+'</small>'+(bal>0.005?'<br><small class=over>عليه '+n(Math.round(bal))+' جنيه</small>':'')+'</span>'
     +(a.lat?'<a class="add sm grey lnk" href="'+mapUrl(a.lat,a.lng)+'" target=_blank rel=noopener>📍</a>':'')
     +'<button class="add sm" onclick="visitFor('+a.id+')">زيارة</button></div>'}).join('')});
  h+='<p><button class="add sm" onclick="t12route()">🧭 رتّب طريق النهاردة</button></p><div id=t12route></div>'}
 else h+='<p class=hint>مفيش مناطق متخططة لليوم ده. ظبط خطتك من «خطتي» في قائمة ☰</p>';
 h+='</div>';
 /* زيارات مستحقة */
 const due=(s.visits||[]).filter(v=>!v.done&&!v.post&&v.next&&v.next<=T);
 if(due.length){h+='<div class=t13sec><h3>🚶 زيارات مستحقة ('+due.length+')</h3>';
  h+=due.map(v=>{const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{};
   return '<div class=t13row><span class=g>'+tyB(a)+'<b>'+esc(a.name||'-')+'</b> <small>'+esc(PURP[v.purpose]||'')+'</small><br><small class='+(v.next<T?'over':'')+'>'+(v.next<T?'فات ميعادها من '+fdate(v.next):'ميعادها النهاردة')+(v.note?' — '+esc(v.note):'')+'</small></span>'
    +'<button class="add sm" onclick="visitFor('+v.customer_id+')">سجّل</button></div>'}).join('')+'</div>'}
 /* اقتراح زيارات حسب التصنيف (A أسبوعي / B كل أسبوعين / C شهري) */
 const lastV={};(s.visits||[]).forEach(v=>{const d=String(v.date||'');if(!lastV[v.customer_id]||d>lastV[v.customer_id])lastV[v.customer_id]=d});
 const sugg=(s.customers||[]).filter(a=>{const iv=Math.round(30/freqOf(s,a.cls));const lv=lastV[a.id]||'';return !lv||daysBetween(lv,T)>=iv})
  .sort((x,y)=>(CLS_ORD[['A','B','C'].includes(x.cls)?x.cls:'B'])-(CLS_ORD[['A','B','C'].includes(y.cls)?y.cls:'B'])||String(lastV[x.id]||'').localeCompare(String(lastV[y.id]||'')));
 if(sugg.length){h+='<div class=t13sec><h3>📌 مستحق زيارة حسب التصنيف ('+sugg.length+')</h3>';
  h+=sugg.slice(0,8).map(a=>{const lv=lastV[a.id]||'';
   return '<div class=t13row><span class=g>'+clsBadge(a)+' '+tyB(a)+'<b>'+esc(a.name)+'</b><br><small class=hint>'+(lv?'آخر زيارة '+fdate(lv):'ماتزارتش قبل كده')+'</small></span><button class="add sm" onclick="visitFor('+a.id+')">سجّل زيارة</button></div>'}).join('');
  if(sugg.length>8)h+='<p class=hint>و '+(sugg.length-8)+' كمان في القايمة</p>';
  h+='</div>'}
 /* مين عليه فلوس */
 const owed=(s.customers||[]).map(a=>{let bal=0;try{bal=ledger(s,a.id).balance}catch(e){}return{a,bal}}).filter(x=>x.bal>0.005).sort((a,b)=>b.bal-a.bal);
 const owedTot=owed.reduce((t,x)=>t+x.bal,0);
 h+='<div class=t13sec><h3>💰 مين عليه فلوس ('+owed.length+(owed.length?' — '+n(Math.round(owedTot))+' جنيه':'')+')</h3>';
 h+=owed.slice(0,12).map(x=>'<div class=t13row><span class=g>'+tyB(x.a)+'<b>'+esc(x.a.name)+'</b><br><small class=over>'+n(Math.round(x.bal))+' جنيه</small></span>'
  +'<button class="add sm" onclick="payFor('+x.a.id+')">💵 تحصيل</button>'
  +(x.a.phone?'<button class="add sm grey" onclick="lateWa('+x.a.id+','+Math.round(x.bal)+')">واتساب</button>':'')
  +'<button class="add sm grey" onclick="invFor('+x.a.id+')">🧾</button></div>').join('')||'<p class=hint>مفيش مديونيات 🎉</p>';
 h+='</div>';
 return h};
/* ===== الأدمن: المناطق (الرئيسية) ===== */
function zonesOfGov(s,gid){return (s.zones||[]).filter(z=>z.gov_id===gid).sort((a,b)=>(a.order||0)-(b.order||0))}
function areasOfZone(s,zid){return (s.areas||[]).filter(a=>a.zone_id===zid).sort((a,b)=>(a.order||0)-(b.order||0))}
function govOfZone(s,zid){const z=(s.zones||[]).find(z2=>z2.id===zid);return z?(s.govs||[]).find(g=>g.id===z.gov_id):null}
V.dash=async function(){const s=store(),m0=month;await feed();
 const rows=[{name:'أنا (المكتب)',uid:'',S:s}];
 (FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];if(S)rows.push({name:r.name,uid:r.uid,S})});
 /* إحصائيات كل مركز ومنطقة مجمعة من كل النسخ */
 const zStats={};const gz=(k,zone_id)=>zStats[k]=zStats[k]||{zone_id,cust:0,sales:0,planned:0,actual:0};
 rows.forEach(x=>{const S=x.S;const cArea={},az={};
  (S.areas||[]).forEach(a=>{az[a.id]=a.zone_id});
  (S.customers||[]).forEach(a=>{cArea[a.id]=a.area_id;const zid=az[a.area_id];if(!zid)return;const st=gz(zid,zid);st.cust++;st.planned+=freqOf(S,a.cls)});
  (S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).forEach(v=>{const zid=az[cArea[v.customer_id]];if(zid)gz(zid,zid).sales+=v.total});
  (S.visits||[]).filter(v=>String(v.date).slice(0,7)===m0).forEach(v=>{const zid=az[cArea[v.customer_id]];if(zid)gz(zid,zid).actual++})});
 const repOfZone=z=>(s.reps||[]).find(r=>(r.zones||[]).includes(z.id));
 let h='<p>الشهر: <input type=month value="'+m0+'" onchange="month=this.value;render()"> <button class="add sm" onclick="refreshFeed()">🔄 تحديث الفريق</button></p>';
 h+='<p class=hint>الهيكل: محافظة ← منطقة ← مركز. العميل بيتربط بمركزه، والمندوب بيتوزع على منطقة (أو أكتر). التارجت والتغطية بيتجمعوا على المنطقة والمحافظة. أي تعديل بيوصل للمناديب تلقائي.</p>';
 (s.govs||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0)).forEach(g=>{
  const zs=zonesOfGov(s,g.id);
  const gst=zs.reduce((t,z)=>{const st=zStats[z.id]||{cust:0,sales:0,planned:0,actual:0};t.cust+=st.cust;t.sales+=st.sales;t.planned+=st.planned;t.actual+=st.actual;t.tgt+=(z.target||0);return t},{cust:0,sales:0,planned:0,actual:0,tgt:0});
  const gcov=gst.planned?Math.round(100*gst.actual/gst.planned):null;
  const gpct=gst.tgt?Math.round(100*gst.sales/gst.tgt):null;
  const gOpen=gst.cust>0||zs.some(z=>repOfZone(z));
  h+='<details class=t13sec style="background:#eef3fb"'+(gOpen?' open':'')+'><summary><b>🏛 '+esc(g.name)+'</b> <small class=hint>'+gst.cust+' جهة · '+zs.length+' منطقة · مبيعات '+n(Math.round(gst.sales))+' ج'+(gpct!=null?' · '+gpct+'%':'')+(gcov!=null?' · تغطية '+gcov+'%':'')+'</small></summary>'
   +'<p style="text-align:left;margin:0 0 6px"><button class="add sm grey" onclick="zoneAdd('+g.id+')">+ منطقة</button></p>';
  zs.forEach(z=>{const st=zStats[z.id]||{cust:0,sales:0,planned:0,actual:0};
   const rep=repOfZone(z);const cov=st.planned?Math.round(100*st.actual/st.planned):null;
   const tpct=z.target?Math.round(100*st.sales/z.target):null;
   const centers=areasOfZone(s,z.id);
   h+='<div class=t13sec><div class=t13row><span class=g><b>📍 '+esc(z.name)+'</b> <small class=hint>'+st.cust+' جهة · '+centers.length+' مركز</small><br>'
    +'<small>مبيعات: <b>'+n(Math.round(st.sales))+'</b> ج · التغطية: '+(cov==null?'-':'<b>'+cov+'%</b> ('+st.actual+'/'+st.planned+')')+'</small><br>'
    +'<small class=hint>'+centers.map(c=>esc(c.name)).join('، ')+'</small></span>'
    +'<button class="add sm grey" onclick="zoneRen('+z.id+')">تعديل</button>'
    +'<button class=x onclick="zoneDel('+z.id+')">×</button></div>'
    +'<div class=t13row><span class=g><small class=hint>المندوب المسؤول</small><br><select onchange="zoneAssign('+z.id+',this.value)"><option value="">— بدون مندوب —</option>'
    +(s.reps||[]).map(r=>'<option value="'+r.id+'" '+(rep&&rep.id===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></span>'
    +'<span class=g><small class=hint>تارجت المنطقة الشهري</small><br><input type=number min=0 step=500 value="'+(z.target||'')+'" placeholder="0" style="width:110px" onchange="zoneTgt('+z.id+',this.value)"></span></div>'
    +(tpct!=null?'<div style="padding:0 8px 8px">'+bar(tpct)+'</div>':'')
    +'<form onsubmit="areaAdd(event,'+z.id+')" style="display:flex;gap:4px;padding:0 8px 8px"><input name=name placeholder="+ مركز جديد في '+esc(z.name)+'" required style="flex:1"><button class="add sm">إضافة</button></form>'
    +'</div>'});
  h+='</details>'});
 /* عملاء بدون مركز */
 const noArea=(s.customers||[]).filter(a=>!a.area_id);
 h+='<div class=t13sec><h3>⚠️ جهات بدون مركز ('+noArea.length+')</h3>';
 h+=noArea.length?noArea.map(a=>'<div class=t13row><span class=g><b>'+esc(a.name)+'</b></span><select onchange="custSetArea(\'\','+a.id+',this.value)"><option value="">اختار المركز</option>'+(s.govs||[]).map(g=>zonesOfGov(s,g.id).map(z=>areasOfZone(s,z.id).map(ar=>'<option value="'+ar.id+'">'+esc(g.name)+' — '+esc(ar.name)+'</option>').join('')).join('')).join('')+'</select></div>').join(''):'<p class=hint>كل الجهات ليها مركز ✅</p>';
 h+='</div>';
 /* تكرار */
 const groups={};(s.customers||[]).forEach(a=>{const k=normNm(a.name);(groups[k]=groups[k]||[]).push(a)});
 const dups=Object.values(groups).filter(g=>g.length>1);
 h+='<div class=t13sec><h3>👥 جهات مكررة ('+dups.length+')</h3>';
 h+=dups.length?dups.map(g=>'<div class=t13row><span class=g><b>'+esc(g[0].name)+'</b> <small class=hint>×'+g.length+'</small></span><button class="add sm" onclick="mergeCust(\'\','+g.map(x=>x.id).join(',')+')">دمج</button></div>').join(''):'<p class=hint>مفيش تكرار ✅</p>';
 h+='</div>';
 return h};
window.zoneAssign=async(zid,rid)=>{const s=store();rid=Number(rid)||null;
 (s.reps||[]).forEach(r=>{r.zones=(r.zones||[]).filter(x=>x!==zid);if(rid&&r.id===rid)r.zones.push(zid)});
 save(s);await pushMaster();render()};
window.zoneTgt=async(zid,v)=>{const s=store();const z=s.zones.find(x=>x.id===zid);if(!z)return;z.target=+v||0;save(s);await pushMaster();render()};
window.zoneAdd=async gid=>{const nm2=prompt('اسم المنطقة الجديدة (مثلاً: المنوفية 3):');if(!nm2||!nm2.trim())return;
 const s=store();s.zones.push({id:nid(s,'zones'),gov_id:gid,name:nm2.trim(),order:s.zones.length+1,target:0});save(s);await pushMaster();render()};
window.zoneRen=async zid=>{const s=store(),z=s.zones.find(x=>x.id===zid);if(!z)return;
 const nm2=prompt('اسم المنطقة:',z.name);if(!nm2||!nm2.trim())return;z.name=nm2.trim();save(s);await pushMaster();render()};
window.zoneDel=async zid=>{const s=store();
 if((s.areas||[]).some(a=>a.zone_id===zid&&(s.customers||[]).some(c=>c.area_id===a.id)))return alert('المنطقة دي فيها عملاء. انقلهم لمراكز تانية الأول.');
 if((s.reps||[]).some(r=>(r.zones||[]).includes(zid)))return alert('المنطقة دي متسندة لمندوب. شيلها من مناطقه الأول.');
 if(!confirm('حذف المنطقة وكل مراكزها؟'))return;
 s.zones=s.zones.filter(z=>z.id!==zid);s.areas=s.areas.filter(a=>a.zone_id!==zid);save(s);await pushMaster();render()};
/* ===== الأدمن: المنتجات ===== */
V.hub=async function(){const s=store();
 const noPrice=(s.products||[]).filter(p=>!(p.price>0));
 let h='<p class=hint>المنتجات وأسعارها أساس ثابت. أي تعديل هنا بيوصل للمناديب تلقائي.</p>';
 h+='<div class=t13sec><h3>💊 المنتجات والأسعار ('+s.products.length+')</h3>';
 h+='<form onsubmit="prodAdd(event)"><input name=name placeholder="اسم الصنف" required><input name=price type=number step=0.01 min=0 placeholder="السعر" required><button class=add>إضافة</button></form>';
 if(noPrice.length)h+='<p class=over>أصناف بدون سعر: '+noPrice.map(p=>esc(p.name)).join('، ')+'</p>';
 h+='<table><tr><th>الصنف</th><th>السعر</th><th></th></tr>'+(s.products||[]).map(p=>'<tr><td>'+esc(p.name)+'</td><td><input type=number step=0.01 min=0 value="'+p.price+'" onchange="prodPrice('+p.id+',this.value)" style="width:90px"></td><td><button class=x onclick="prodDel('+p.id+')">×</button></td></tr>').join('')+'</table></div>';
 return h};
window.areaAdd=async(e,zid)=>{e.preventDefault();const f=new FormData(e.target);const s=store();
 s.areas.push({id:nid(s,'areas'),zone_id:zid||null,name:String(f.get('name')).trim(),order:areasSorted(s).length+1});save(s);await pushMaster();render()};
window.areaRen=async id=>{const s=store(),a=s.areas.find(x=>x.id===id);if(!a)return;
 const nm2=prompt('اسم المركز:',a.name);if(!nm2||!nm2.trim())return;a.name=nm2.trim();save(s);await pushMaster();render()};
window.areaDel=async id=>{const s=store();
 if((s.customers||[]).some(c=>c.area_id===id))return alert('المركز ده فيه جهات. انقلهم لمركز تاني الأول.');
 if(!confirm('حذف المركز؟'))return;s.areas=s.areas.filter(a=>a.id!==id);save(s);await pushMaster();render()};
window.custSetArea=async(uid,id,aid)=>{aid=Number(aid)||null;
 if(uid){await withRepState(uid,S=>{const a=(S.customers||[]).find(x=>x.id===id);if(a)a.area_id=aid});await feed(true)}
 else{const s=store();const a=s.customers.find(x=>x.id===id);if(a)a.area_id=aid;save(s)}
 render()};
window.mergeCust=async(uid,idsCsv)=>{const ids=String(idsCsv).split(',').map(Number);if(ids.length<2)return;
 const keep=Math.min(...ids);
 const doIt=S=>{const ks=S.customers.find(x=>x.id===keep);if(!ks)return 0;
  (S.invoices||[]).forEach(v=>{if(ids.includes(v.customer_id))v.customer_id=keep});
  (S.payments||[]).forEach(p=>{if(ids.includes(p.customer_id))p.customer_id=keep});
  (S.visits||[]).forEach(v=>{if(ids.includes(v.customer_id))v.customer_id=keep});
  const before=S.customers.length;S.customers=S.customers.filter(x=>x.id===keep||!ids.includes(x.id));return before-S.customers.length};
 if(!confirm('الدمج بينقل كل فواتير وتحصيلات وزيارات الحسابات المكررة على أقدم حساب ويمسح الباقي. متابعة؟'))return;
 if(uid){await withRepState(uid,doIt);await feed(true)}else{const s=store();doIt(s);save(s)}
 render()};
window.prodAdd=async e=>{e.preventDefault();const f=new FormData(e.target);const s=store();
 s.products.push({id:nid(s,'products'),name:String(f.get('name')).trim(),price:+f.get('price')||0,discount:0});save(s);await pushMaster();render()};
window.prodPrice=async(id,v)=>{const s=store();const p=s.products.find(x=>x.id===id);if(!p)return;p.price=+v||0;save(s);await pushMaster();render()};
window.prodDel=async id=>{const s=store();
 if((s.invoices||[]).some(v=>(v.items||[]).some(it=>it.product_id===id)))return alert('الصنف ده متسجل في فواتير، مينفعش يتمسح. تقدر تصفّر سعره بدل كده.');
 if(!confirm('حذف الصنف؟'))return;s.products=s.products.filter(p=>p.id!==id);save(s);await pushMaster();render()};
/* مزامنة البيانات الرئيسية لكل المناديب */
async function pushMaster(){if(!isAdmin()||!window.cloudTeamList||!window.cloudRepSave)return;
 try{const reps=await cloudTeamList();const m=masterOf();
  for(const r of reps){try{let S=await cloudRepFetch(r.uid);if(!S)continue;
   S.govs=JSON.parse(JSON.stringify(m.govs));S.zones=JSON.parse(JSON.stringify(m.zones));S.areas=JSON.parse(JSON.stringify(m.areas));S.products=JSON.parse(JSON.stringify(m.products));
   const oldCfg=S.cfg||{};S.cfg=Object.assign({},m.cfg,{repname:oldCfg.repname||''});
   S.reps=JSON.parse(JSON.stringify(m.reps));
   /* تارجت المندوب بس اللي يوصله */
   const meRow=(m.reps||[]).find(x=>x.uid===r.uid);
   S.targets=(store().targets||[]).filter(t=>meRow&&t.rep_id===meRow.id);
   await cloudRepSave(r.uid,S)}catch(e){console.warn('pushMaster',e)}}}catch(e){console.warn(e)}}
/* كتابة في نسخة مندوب */
async function withRepState(uid,fn){const S=await cloudRepFetch(uid);if(!S)throw new Error('مش قادر أقرا نسخة المندوب');const r=fn(S);await cloudRepSave(uid,S);return r}
/* ===== الجهات ===== */
let fltTy='';
V.accounts=async function(){const s=store();
 const tySel='<select onchange="fltTy=this.value;render()"><option value="">كل الأنواع</option>'+Object.entries(TY).map(([k,v])=>'<option value="'+k+'" '+(fltTy===k?'selected':'')+'>'+v+'</option>').join('')+'</select>';
 if(isRep()){
  const areas=myAreas(s);
  let h='<h3>➕ جهة جديدة (دكتور / صيدلية / مخزن / مستشفى)</h3><form onsubmit="custAdd(event)"><input name=name placeholder="اسم العميل" required>'
   +'<select name=type>'+Object.entries(TY).map(([k,v])=>'<option value="'+k+'"'+(k==='pharmacy'?' selected':'')+'>'+v+'</option>').join('')+'</select>'
   +'<select name=cls title="التصنيف"><option value="A">A — أسبوعي</option><option value="B" selected>B — كل أسبوعين</option><option value="C">C — شهري</option></select>'
   +(areas.length?'<select name=area_id required><option value="">اختار المركز *</option>'+areas.map(a=>{const g=govOfZone(s,a.zone_id);return '<option value="'+a.id+'">'+esc(a.name)+(g?' — '+esc(g.name):'')+'</option>'}).join('')+'</select>':'')
   +'<select name=aff_id title="الدكتور تابع لأنهي مستشفى/عيادة (اختياري)"><option value="">تابع لـ.. (للدكاترة)</option>'+(s.customers||[]).filter(a=>['hospital','center','clinic'].includes(a.type)).map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+'</select>'
   +'<input name=contact placeholder="الشخص المسؤول"><input name=phone placeholder="التليفون"><button class=add>إضافة</button></form>';
  const myD=(s.delreqs||[]).filter(q=>q.status==='pending');
  if(myD.length)h+='<p class=hint>طلبات حذف مستنية الأدمن: '+myD.map(q=>esc(q.name)).join('، ')+'</p>';
  h+='<p>'+tySel+'</p><table><tr><th>الاسم</th><th>النوع</th><th>الفئة</th><th>المركز</th><th>تليفون</th><th></th></tr>'+(s.customers||[]).filter(a=>!fltTy||a.type===fltTy).map(a=>{const ar=(s.areas||[]).find(x=>x.id===a.area_id);
   return '<tr><td><a href="#stmt" onclick="stmtFor('+a.id+');return false">'+esc(a.name)+'</a>'+affNm(s,a)+'</td><td>'+esc(TY[a.type]||a.type||'')+'</td><td><select onchange="custCls(\'\','+a.id+',this.value)">'+['A','B','C'].map(c=>'<option '+( (a.cls||'B')===c?'selected':'')+'>'+c+'</option>').join('')+'</select></td><td>'+esc(ar?ar.name:'⚠️ بدون')+'</td><td dir=ltr>'+esc(a.phone||'')+'</td><td><button class="add sm grey" onclick="custEdit('+a.id+')">✎</button> <button class=x onclick="reqDel('+a.id+')" title="طلب حذف">🗑</button></td></tr>'}).join('')+'</table>';
  return h}
 await feed();
 const all=allCustomers();
 let h='<h3>➕ جهة جديدة (دكتور / صيدلية / مخزن / مستشفى)</h3><form onsubmit="custAdd(event)"><input name=name placeholder="اسم العميل" required>'
  +'<select name=type>'+Object.entries(TY).map(([k,v])=>'<option value="'+k+'"'+(k==='pharmacy'?' selected':'')+'>'+v+'</option>').join('')+'</select>'
  +'<select name=cls title="التصنيف"><option value="A">A — أسبوعي</option><option value="B" selected>B — كل أسبوعين</option><option value="C">C — شهري</option></select>'
  +(s.areas.length?'<select name=area_id required><option value="">اختار المركز *</option>'+areasSorted(s).map(a=>{const g=govOfZone(s,a.zone_id);return '<option value="'+a.id+'">'+esc(a.name)+(g?' — '+esc(g.name):'')+'</option>'}).join('')+'</select>':'')
  +'<select name=aff_id title="الدكتور تابع لأنهي مستشفى/عيادة (اختياري)"><option value="">تابع لـ.. (للدكاترة)</option>'+(s.customers||[]).filter(a=>['hospital','center','clinic'].includes(a.type)).map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+'</select>'
  +'<input name=contact placeholder="الشخص المسؤول"><input name=phone placeholder="التليفون">'
  +'<select name=owner><option value="">المكتب (أنا)</option>'+(FEED.reps||[]).map(r=>'<option value="'+r.uid+'">'+esc(r.name||'')+'</option>').join('')+'</select><button class=add>إضافة</button></form>';
 h+='<p>'+tySel+'</p><table><tr><th>الاسم</th><th>النوع</th><th>الفئة</th><th>المركز</th><th>المندوب</th><th>المتبقي</th><th></th></tr>'+all.filter(x=>!fltTy||x.a.type===fltTy).map(x=>{const ar=(x.S.areas||s.areas||[]).find(ar2=>ar2.id===x.a.area_id);let bal=0;try{bal=ledger(x.S,x.a.id).balance}catch(e){}
  return '<tr><td>'+esc(x.a.name)+affNm(x.S,x.a)+'</td><td>'+esc(TY[x.a.type]||x.a.type||'')+'</td><td><select onchange="custCls(\''+x.uid+'\','+x.a.id+',this.value)">'+['A','B','C'].map(c=>'<option '+((x.a.cls||'B')===c?'selected':'')+'>'+c+'</option>').join('')+'</select></td><td>'+esc(ar?ar.name:'⚠️ بدون')+'</td><td>'+esc(x.owner)+'</td><td class="'+(bal>0.005?'over':'')+'">'+n(Math.round(bal))+'</td>'
  +'<td>'+(x.uid?'':'<button class="add sm grey" onclick="custEdit('+x.a.id+')">✎</button> <button class=x onclick="custDel('+x.a.id+')">×</button>')+'</td></tr>'}).join('')+'</table>';
 return h};
window.custAdd=async e=>{e.preventDefault();const f=new FormData(e.target);
 const row={name:String(f.get('name')).trim(),type:f.get('type'),aff_id:Number(f.get('aff_id'))||null,cls:['A','B','C'].includes(f.get('cls'))?f.get('cls'):'B',area_id:Number(f.get('area_id'))||null,contact:String(f.get('contact')||'').trim(),phone:String(f.get('phone')||'').trim(),notes:'',discount:0,lat:null,lng:null};
 if(!row.area_id&&store().areas.length)return alert('لازم تختار مركز للجهة');
 const uid=isRep()?null:String(f.get('owner')||'');
 if(uid){await withRepState(uid,S=>{S.customers.push(Object.assign({id:nid(S,'customers'),rep_id:(S.reps||[])[0]?S.reps[0].id:null},row))});await feed(true)}
 else{const s=store();if(isRep()){const me=myRepRow(s);row.rep_id=me?me.id:null}
  s.customers.push(Object.assign({id:nid(s,'customers')},row));save(s)}
 render()};
window.custEdit=id=>{const s=store();const a=s.customers.find(x=>x.id===id);if(!a)return;
 const nm2=prompt('اسم العميل:',a.name);if(nm2==null)return;if(nm2.trim())a.name=nm2.trim();
 const ph=prompt('التليفون:',a.phone||'');if(ph!=null)a.phone=ph.trim();
 const ct=prompt('الشخص المسؤول:',a.contact||'');if(ct!=null)a.contact=ct.trim();
 save(s);render()};
window.custDel=async id=>{const s=store();const a=s.customers.find(x=>x.id===id);if(!a)return;
 if(!confirm('حذف العميل "'+a.name+'" نهائي؟ (فواتيره وتحصيلاته هتفضل في التقارير القديمة بس مش هيبقى له كشف حساب)'))return;
 s.customers=s.customers.filter(x=>x.id!==id);save(s);render()};
window.custCls=async(uid,id,c)=>{if(!['A','B','C'].includes(c))return;
 if(uid){await withRepState(uid,S=>{const a=(S.customers||[]).find(x=>x.id===id);if(a)a.cls=c});await feed(true)}
 else{const s=store();const a=s.customers.find(x=>x.id===id);if(a)a.cls=c;save(s)}
 render()};
window.reqDel=id=>{const s=store();const a=s.customers.find(x=>x.id===id);if(!a)return;
 let reason=prompt('طلب حذف العميل "'+a.name+'".\nاكتب سبب الحذف (إجباري):','');
 if(reason===null)return;if(!String(reason).trim())return alert('لازم تكتب سبب الحذف عشان الطلب يتبعت للأدمن.');
 s.delreqs=s.delreqs||[];
 if(s.delreqs.find(q=>q.status==='pending'&&q.name===a.name))return alert('فيه طلب حذف للعميل ده مستني الأدمن بالفعل.');
 s.delreqs.push({id:nid(s,'delreqs'),customer_id:a.id,name:a.name,reason:String(reason).trim(),rep_name:WHO?WHO.name:'',at:new Date().toISOString(),status:'pending'});
 save(s);alert('اتبعت طلب الحذف للأدمن ✅');render()};
window.stmtFor=id=>{stmtAcc=id;go('statement')};
/* ===== الفواتير ===== */
window.newInvoice=()=>{draft=null;go('invoices')};
window.invFor=id=>{draft={customer_id:id};go('invoices')};
V.invoices=async function(){const s=store(),cfg=s.cfg||{};
 if(isRep()&&!(s.customers||[]).length)return '<p class=hint>لسه مفيش جهات في قائمتك. ضيف جهة من «جهاتي» الأول.</p>';
 const list=(s.invoices||[]).slice().sort((a,b)=>b.id-a.id);
 if(!draft||!draft.items)draft={customer_id:((s.customers||[]).filter(isBuyer)[0]||{}).id||'',rep_id:isRep()&&myRepRow(s)?myRepRow(s).id:null,dist:cfg.dist||'',date:TODAY(),discount:draft&&draft.customer_id?0:(((s.customers||[]).filter(isBuyer)[0]||{}).discount||0),terms:null,paid:'',items:[],pend:{}};
 if(draft.customer_id&&!s.customers.find(a=>a.id===draft.customer_id&&isBuyer(a)))draft.customer_id=((s.customers||[]).filter(isBuyer)[0]||{}).id||'';
 const d=draft;if(!d.pend)d.pend={};
 const sub=r2(d.items.reduce((a,i)=>a+i.total,0)),disc=r2(sub*(+d.discount||0)/100),tot=r2(sub-disc);
 const custOpts=sel=>(s.customers||[]).filter(isBuyer).map(a=>`<option value="${a.id}" ${a.id==sel?'selected':''}>${esc(a.name)} — ${TY[a.type]||''}</option>`).join('');
 const prodOpts=sel=>(s.products||[]).map(p=>`<option value="${p.id}" ${p.id==sel?'selected':''}>${esc(p.name)}</option>`).join('');
 const itemRows=d.items.map((it,i)=>{const p=(s.products||[]).find(p=>p.id===it.product_id)||{};
  return `<tr><td>${esc(p.name||'-')}</td><td>${n(it.qty)}</td><td>${esc(it.expiry||'')}</td><td>${esc(it.batch||'')}</td><td>${n(it.price)}</td><td>${n(it.total)}</td><td><button class=x onclick="rmItem(${i})">×</button></td></tr>`}).join('');
 const draftHtml=d.items.length
  ?`<table><tr><th>الصنف</th><th>العدد</th><th>الصلاحية</th><th>التشغيلة</th><th>السعر</th><th>الإجمالي</th><th></th></tr>${itemRows}</table>
  <div class=panel><div>الإجمالي قبل الخصم: <b>${n(sub)}</b></div><div>الخصم (${n(d.discount)}%): <b>${n(disc)}</b></div><div>إجمالي الفاتورة: <b>${n(tot)}</b></div></div>
  <button class=add onclick="saveInv()">حفظ الفاتورة</button>`:'<p class=hint>ضيف الأصناف الأول.</p>';
 return `<h3>فاتورة جديدة</h3>
 <form onsubmit="return false">
 <select onchange="setDraft('customer_id',this.value)">${custOpts(d.customer_id)}</select>
 <input type=date value="${d.date}" onchange="setDraft('date',this.value)">
 <input type=number step=0.01 min=0 max=100 value="${d.discount}" placeholder="الخصم %" onchange="setDraft('discount',this.value)">
 <label class=fl>مدة السداد (يوم)<input type=number min=0 value="${d.terms==null?(cfg.terms==null?30:cfg.terms):d.terms}" onchange="setDraft('terms',this.value)"></label>
 <label class=fl>المدفوع الآن (اختياري)<input type=number step=0.01 min=0 value="${d.paid||''}" onchange="setDraft('paid',this.value)"></label>
 </form>
 <form onsubmit="addItem(event)"><select name=product_id onchange="pickPrice(this.value)">${prodOpts(d.pend.product_id)}</select>
 <input name=qty type=number step=1 placeholder="العدد" required oninput="pend('qty',this.value)">
 <input id=iprice name=price type=number step=0.01 placeholder="السعر" value="${d.pend.price||''}" oninput="pend('price',this.value)">
 <input id=iexp name=expiry placeholder="الصلاحية (2029-11)" value="${d.pend.expiry||''}" oninput="pend('expiry',this.value)">
 <input id=ibatch name=batch placeholder="التشغيلة" value="${d.pend.batch||''}" oninput="pend('batch',this.value)">
 <button class=add>إضافة صنف</button></form>
 ${draftHtml}
 <h3>الفواتير (${list.length})</h3>
 ${list.map(v=>{const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{};
  return `<div class=invrow><span class=no>${esc(v.number)}</span><span class=m>${esc(a.name||'(عميل محذوف)')}${v.rep_name?' <small class=hint>· '+esc(v.rep_name)+'</small>':''}<br><small>${fdate(v.date)}</small></span><b>${n(v.total)}</b><button class="add sm" onclick="go('inv-${v.id}')">عرض</button>${isAdmin()&&!v.tr?`<button class=x onclick="delInv(${v.id})">×</button>`:''}</div>`}).join('')||'<p class=hint>لسه مفيش فواتير</p>'}`};
window.setDraft=(k,v)=>{draft=draft||{};draft[k]=(k==='discount'||k==='customer_id')?Number(v)||0:v;
 if(k==='customer_id'){const a=store().customers.find(x=>x.id===Number(v));if(a)draft.discount=a.discount||0}
 if(k==='discount'||k==='customer_id')render()};
window.pend=(k,v)=>{if(draft)draft.pend[k]=v};
window.pickPrice=id=>{if(!draft)return;const s=store(),p=(s.products||[]).find(x=>x.id==id);draft.pend.product_id=id;
 if(p)draft.pend.price=p.price;const a=$('#iprice');if(a)a.value=draft.pend.price||''};
window.addItem=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();const p=(s.products||[]).find(x=>x.id==f.product_id)||{};
 const qty=Number(f.qty)||0,price=f.price===''?(p.price||0):Number(f.price);
 if(!qty)return alert('اكتب العدد');
 draft.items.push({product_id:Number(f.product_id),qty,price,expiry:f.expiry||'',batch:f.batch||'',total:r2(qty*price)});
 draft.pend={};render()};
window.rmItem=i=>{draft.items.splice(i,1);render()};
window.saveInv=()=>{const d=draft;if(!d||!d.items.length)return alert('ضيف صنف واحد على الأقل');
 if(!d.customer_id)return alert('اختار العميل');
 const sub=r2(d.items.reduce((a,i)=>a+i.total,0)),disc=r2(sub*(+d.discount||0)/100),tot=r2(sub-disc);
 const s=store(),id=nid(s,'invoices'),num=Number(s.cfg.invno||1);
 const me=isRep()?myRepRow(s):null;
 const inv={id,number:String(num),date:d.date,at:new Date().toISOString(),customer_id:Number(d.customer_id),
  rep_id:isRep()?(me?me.id:null):(d.rep_id||null),rep_name:isRep()?(me?me.name:(WHO?WHO.name:'')):(WHO?WHO.name:'أنا'),
  dist:d.dist||s.cfg.dist||'',terms:d.terms==null||d.terms===''?(s.cfg.terms!=null?s.cfg.terms:30):Number(d.terms),
  discount:+d.discount||0,subtotal:sub,total:tot,note:'',tr:0,items:d.items};
 s.cfg.invno=num+1;
 const paid=+d.paid||0;
 if(paid>0)s.payments.push({id:nid(s,'payments'),date:inv.date,customer_id:inv.customer_id,amount:r2(Math.min(paid,tot)),note:'دفعة مع فاتورة '+inv.number,rep_id:inv.rep_id,rep_name:inv.rep_name});
 s.invoices.push(inv);save(s);draft=null;cur='inv-'+id;try{location.hash=cur}catch(e){}render()};
window.delInv=id=>{if(!isAdmin())return;const s=store();if(!confirm('حذف الفاتورة نهائي؟'))return;
 s.invoices=s.invoices.filter(x=>x.id!==id);save(s);render()};
V.inv=function(id){const s=store(),v=(s.invoices||[]).find(x=>x.id==id);if(!v)return '<p>الفاتورة غير موجودة</p>';
 const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{},cfg=s.cfg||{};
 const rows=v.items.map((it,i)=>{const p=(s.products||[]).find(p=>p.id===it.product_id)||{};
  return `<tr><td>${i+1}</td><td>${esc(p.name||'-')}</td><td>${n(it.qty)}</td><td>${esc(it.expiry||'')}</td><td>${esc(it.batch||'')}</td><td>${n(it.price)}</td><td>${n(it.total)}</td></tr>`}).join('');
 return `<div class=noprint><button class=add onclick="window.print()">طباعة الفاتورة</button> <button class=add onclick="shareInv(${v.id})">📤 واتساب</button> <button class="add grey" onclick="go('invoices')">رجوع</button></div>
 <div class=inv>
  <div class=inv-top><div class=inv-co>${cfg.logo?`<img src="${cfg.logo}" style="max-height:52px"><br>`:''}<b>${esc(cfg.company_ar||'')}</b><div>${esc(cfg.company_en||'')}</div><div>س . ج : <span dir=ltr>${esc(cfg.cr||'')}</span></div><div>ب ض : <span dir=ltr>${esc(cfg.tax||'')}</span></div>${cfg.address?`<div>العنوان : ${esc(cfg.address)}</div>`:''}</div><div class=inv-ttl>فاتورة</div></div>
  <div class=inv-line><div>فاتوره رقم : <b dir=ltr>${esc(v.number)}</b></div><div>التاريخ : ${fdate(v.date)}</div><div>الموزع : ${esc(v.dist||cfg.dist||'')}</div></div>
  <div class=inv-line><div>إسم العميل : <b>${esc(a.name||'')}</b></div><div>رقم تليفون : <span dir=ltr>${esc(a.phone||'')}</span></div><div>المندوب : ${esc(v.rep_name||'')}</div></div>
  ${v.tr?`<div class=inv-line><div>${esc(v.note||'رصيد مرحّل')}</div></div>`:`<table class=inv-tbl><thead><tr><th>م</th><th>إسم الصنف</th><th>العدد</th><th>تاريخ الصلاحيه</th><th>التشغيله</th><th>سعر الجمهور</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>`}
  <div class=inv-tot><div><span>الاجمالي قبل الخصم :</span><b>${n(v.subtotal)}</b></div><div><span>اجمالي خصم الصنف :</span><b>${n(v.discount)} %</b></div><div class=grand><span>اجمالي الفاتوره :</span><b>${n(v.total)}</b></div></div>
  <div class=inv-note>استلمت البضاعه المذكوره عاليه بحاله جيده وانا مسئول عن سداد قيمتها للشركه</div>
  <div class=inv-sign><div>المستلم<br>.................</div><div>التوقيع<br>.................</div></div>
 </div>`};
window.shareInv=id=>{const s=store(),v=(s.invoices||[]).find(x=>x.id==id);if(!v)return;
 const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{},c=s.cfg||{};
 let t=`فاتورة رقم ${v.number}\n${c.company_ar||''}\nالعميل: ${a.name||''}\nالتاريخ: ${fdate(v.date)}\n`;
 v.items.forEach((it,i)=>{const p=(s.products||[]).find(p=>p.id===it.product_id)||{};t+=`${i+1}) ${p.name||''} × ${n(it.qty)} = ${n(it.total)}\n`});
 t+=`الإجمالي قبل الخصم: ${n(v.subtotal)}\nالخصم: ${n(v.discount)}%\nالإجمالي المطلوب: ${n(v.total)} جنيه`;
 shareText(t)};
/* ===== التحصيل ===== */
window.payFor=id=>{stmtAcc=id;go('payments')};
V.payments=async function(){const s=store();
 if(stmtAcc==null||!(s.customers||[]).find(a=>a.id===stmtAcc&&isBuyer(a)))stmtAcc=((s.customers||[]).filter(isBuyer)[0]||{}).id||null;
 const list=(s.payments||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 return `<h3>تسجيل تحصيل</h3><form onsubmit="payAdd(event)"><select name=customer_id>${(s.customers||[]).filter(isBuyer).map(a=>`<option value="${a.id}" ${a.id==stmtAcc?'selected':''}>${esc(a.name)} — ${TY[a.type]||''}</option>`).join('')}</select><input name=amount type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=date type=date value="${TODAY()}"><input name=note placeholder="ملاحظة (رقم إيصال..)"><button class=add>تسجيل</button></form>
 <h3>التحصيلات (${list.length})</h3>
 ${list.map(p=>{const a=(s.customers||[]).find(x=>x.id===p.customer_id)||{};
  return `<div class=invrow><span class=no>💵</span><span class=m>${TY[a.type]?`<small class=hint>${TY[a.type]}</small> `:''}<b>${esc(a.name||'(جهة محذوفة)')}</b>${p.rep_name?' <small class=hint>· '+esc(p.rep_name)+'</small>':''}<br><small>${fdate(p.date)}${p.note?' — '+esc(p.note):''}</small></span><b>${n(p.amount)}</b>${isAdmin()?`<button class=x onclick="payDel(${p.id})">×</button>`:''}</div>`}).join('')||'<p class=hint>لسه مفيش تحصيلات</p>'}`};
window.payAdd=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 const a=Number(f.amount);if(!(a>0))return alert('اكتب المبلغ');
 const me=isRep()?myRepRow(s):null;
 s.payments.push({id:nid(s,'payments'),customer_id:Number(f.customer_id),amount:a,date:f.date||TODAY(),note:f.note||'',rep_id:me?me.id:null,rep_name:me?me.name:(WHO?WHO.name:'')});
 save(s);stmtAcc=Number(f.customer_id);render()};
window.payDel=id=>{if(!isAdmin())return;const s=store();if(!confirm('حذف التحصيل؟'))return;s.payments=s.payments.filter(p=>p.id!==id);save(s);render()};
/* ===== الزيارات ===== */
window.visitFor=id=>{stmtAcc=id;go('visits')};
V.visits=async function(){const s=store(),T=TODAY();
 if(stmtAcc==null||!(s.customers||[]).find(a=>a.id===stmtAcc))stmtAcc=null;
 const list=(s.visits||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const up=(s.visits||[]).filter(v=>!v.done&&v.next).sort((a,b)=>String(a.next).localeCompare(String(b.next)));
 return `<h3>تسجيل زيارة</h3>
 <form onsubmit="visitAdd(event)"><select name=customer_id>${(s.customers||[]).map(a=>`<option value="${a.id}" ${a.id==stmtAcc?'selected':''}>${esc(a.name)} — ${TY[a.type]||''}</option>`).join('')}</select>
 <label class=fl>تاريخ الزيارة<input name=date type=date value="${T}" required></label>
 <label class=fl>نوع الزيارة<select name=purpose>${Object.entries(PURP).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <label class=fl>ميعاد الزيارة الجاية<input name=next type=date></label>
 <input name=note placeholder="ملخص الزيارة / الاتفاق">
 <input name=samples placeholder="عينات / منتجات اتناقشت أو اتسلمت (اختياري)">
 <input type=hidden name=lat><input type=hidden name=lng><input type=hidden name=acc><input type=hidden name=gtime>
 <div class=panel><button type=button class="add sm" onclick="visitLoc()">📍 تسجيل موقعي الحالي</button> <span id=locst class=hint>هيتسجل تلقائي عند الحفظ لو الموقع مفتوح</span></div>
 <button class=add>تسجيل الزيارة</button></form>
 ${up.length?'<div class=panel><b>زيارات جاية</b>'+up.map(v=>{const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{};const d=daysBetween(T,v.next);
  return `<div class="al ${d<0?'red':'amber'}">${d<0?'⚠️ فايتة من '+dstr(-d):d===0?'النهاردة':'بعد '+dstr(d)} - ${esc(a.name||'')} <small>${fdate(v.next)}</small>${v.post?' <small>(⏸ مؤجلة)</small>':''} <button class="add sm" onclick="visitDone(${v.id})">تمت</button> <button class="add sm grey" onclick="visitPost(${v.id})">أجلها</button></div>`}).join('')+'</div>':''}
 <h3>كل الزيارات (${list.length})</h3>
 ${list.map(v=>{const a=(s.customers||[]).find(x=>x.id===v.customer_id)||{};const late=!v.done&&v.next&&v.next<=T;
  return `<div class="invrow vcard"><span class=no>🗓️</span><span class=m>${TY[a.type]?`<small class=hint>${TY[a.type]}</small> `:''}<b>${esc(a.name||'(جهة محذوفة)')}</b> <small>${PURP[v.purpose]||v.purpose||''}</small><br><small>${fdate(v.date)}${v.note?' — '+esc(v.note):''}</small>${v.samples?`<br><small class=hint>🎁 ${esc(v.samples)}</small>`:''}${v.next?`<br><small class="${late?'over':''}">الزيارة الجاية: ${fdate(v.next)}</small>`:''}${v.lat?`<br><small>📍 <a href="${mapUrl(v.lat,v.lng)}" target=_blank rel=noopener>الموقع على الخريطة</a></small>`:''}</span>
  <span class=vbtns><button class="add sm" onclick="visitWa(${v.id})">واتساب</button><button class="add sm" onclick="visitNext(${v.id})">ميعاد</button>${v.lat?`<button class="add sm" onclick="visitSetAcc(${v.id})">${a.lat?'حدّث موقع العميل':'احفظ كموقع العميل'}</button>`:''}${isAdmin()?`<button class=x onclick="visitDel(${v.id})">×</button>`:''}</span></div>`}).join('')||'<p class=hint>لسه مفيش زيارات</p>'}`};
const gpsGet=()=>new Promise((ok,no)=>{if(!navigator.geolocation)return no(new Error('الجهاز لا يدعم الموقع'));navigator.geolocation.getCurrentPosition(p=>ok({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)}),e=>no(e),{enableHighAccuracy:true,timeout:15000,maximumAge:0})});
const gpsErr=e=>e&&e.code===1?'الموقع مرفوض: اسمح للموقع من إعدادات المتصفح':e&&e.code===3?'انتهى الوقت، جرب في مكان مفتوح':'تعذر تحديد الموقع';
window.visitLoc=async()=>{const f=document.querySelector('form[onsubmit="visitAdd(event)"]'),st0=document.getElementById('locst');if(!f)return;st0.textContent='جاري تحديد الموقع...';
 try{const g=await gpsGet();f.lat.value=g.lat;f.lng.value=g.lng;f.acc.value=g.acc;f.gtime.value=new Date().toTimeString().slice(0,5);st0.innerHTML='✅ تم تسجيل الموقع (دقة '+g.acc+' م)'}catch(e){st0.textContent='⚠️ '+gpsErr(e)}};
window.visitAdd=async e=>{e.preventDefault();const form=e.target;
 if(!form.lat.value){const st0=document.getElementById('locst');if(st0)st0.textContent='جاري تحديد الموقع...';try{const g=await gpsGet();form.lat.value=g.lat;form.lng.value=g.lng;form.acc.value=g.acc;form.gtime.value=new Date().toTimeString().slice(0,5)}catch(x){}}
 const f=Object.fromEntries(new FormData(form)),s=store();const me=isRep()?myRepRow(s):null;
 const v={id:nid(s,'visits'),customer_id:Number(f.customer_id),rep_id:me?me.id:null,date:f.date||TODAY(),purpose:f.purpose,note:f.note||'',samples:f.samples||'',next:f.next||'',done:0,at:new Date().toISOString()};
 if(f.lat){v.lat=+f.lat;v.lng=+f.lng;v.acc=+f.acc||0;v.time=f.gtime||''}
 s.visits.push(v);save(s);stmtAcc=null;render()};
window.visitDone=id=>{const s=store(),v=s.visits.find(x=>x.id===id);if(!v)return;v.done=1;v.post=0;save(s);render()};
window.visitPost=id=>{const s=store(),v=s.visits.find(x=>x.id===id);if(!v)return;v.post=1;save(s);render()};
window.visitNext=id=>{const s=store(),v=s.visits.find(x=>x.id===id);if(!v)return;const d=prompt('ميعاد الزيارة الجاية (سنة-شهر-يوم)',v.next||TODAY());if(!d)return;v.next=d;v.done=0;save(s);render()};
window.visitSetAcc=id=>{const s=store(),v=s.visits.find(x=>x.id===id);if(!v||!v.lat)return;const a=s.customers.find(x=>x.id===v.customer_id);if(!a)return;
 if(a.lat&&!confirm('العميل له موقع محفوظ. تستبدله بموقع الزيارة دي؟'))return;a.lat=v.lat;a.lng=v.lng;save(s);render()};
window.visitDel=id=>{if(!isAdmin())return;const s=store();if(!confirm('حذف الزيارة؟'))return;s.visits=s.visits.filter(v=>v.id!==id);save(s);render()};
window.visitWa=id=>{const s=store(),v=s.visits.find(x=>x.id===id);if(!v)return;const a=s.customers.find(x=>x.id===v.customer_id)||{},c=s.cfg||{};
 const t=`مساء الخير${a.contact?' '+a.contact:''}،\nمعك ${c.dist||''} من ${c.company_ar||''}.\n${v.note?'بخصوص: '+v.note+'\n':''}تحب نحدد ميعاد زيارة${v.next?' يوم '+fdate(v.next):''}؟`;
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};
/* ===== كشف حساب ===== */
V.statement=async function(){const s=store();if(!stmtAcc||!(s.customers||[]).find(a=>a.id===stmtAcc))stmtAcc=s.customers[0]?s.customers[0].id:null;
 const a=s.customers.find(x=>x.id===stmtAcc);if(!a)return '<p class=hint>ضيف عميل الأول.</p>';
 const L=ledger(s,a.id),T=TODAY(),cfg=s.cfg;const odT=L.overdue.reduce((x,r)=>x+r.rem,0);
 const ev=[...L.invs.map(v=>({d:v.date,t:'فاتورة '+v.number,debit:v.total,credit:0})),...L.pays.map(p=>({d:p.date,t:'تحصيل'+(p.note?' - '+p.note:''),debit:0,credit:p.amount}))].sort((x,y)=>String(x.d).localeCompare(String(y.d)));
 let run=0;const led=ev.map(e=>{run=r2(run+e.debit-e.credit);return `<tr><td>${fdate(e.d)}</td><td>${esc(e.t)}</td><td>${e.debit?n(e.debit):''}</td><td>${e.credit?n(e.credit):''}</td><td>${n(run)}</td></tr>`}).join('');
 return `<div class=noprint><select onchange="stmtAcc=Number(this.value);render()">${(s.customers||[]).map(x=>`<option value="${x.id}" ${x.id==stmtAcc?'selected':''}>${esc(x.name)}</option>`).join('')}</select> <button class=add onclick="window.print()">طباعة الكشف</button> <button class=add onclick="shareStmt()">📤 واتساب</button></div>
 <div class=inv-top><div class=inv-co><b>${esc(cfg.company_ar||'')}</b><div>${esc(cfg.company_en||'')}</div></div><div class=inv-ttl>كشف حساب</div></div>
 <div class=inv-line><div>العميل: <b>${esc(a.name)}</b></div><div>تليفون: <span dir=ltr>${esc(a.phone||'')}</span></div><div>بتاريخ: ${fdate(T)}</div></div>
 <div class=cards><div class=card>إجمالي الفواتير<b>${n(L.owed)}</b></div><div class=card>المدفوع<b>${n(L.paid)}</b></div><div class=card>المتبقي<b class="${L.balance>0?'over':''}">${n(L.balance)}</b></div><div class=card>المتأخر<b class="${odT?'over':''}">${n(odT)}</b></div></div>
 <h3>الفواتير</h3><table><tr><th>رقم</th><th>التاريخ</th><th>الإجمالي</th><th>الاستحقاق</th><th>المسدد</th><th>المتبقي</th><th>الحالة</th></tr>${L.rows.map(r=>{const st=r.rem<=0.005?'مسددة':r.due<T?`متأخرة ${daysBetween(r.due,T)} يوم`:'لسه في ميعادها';return `<tr><td>${esc(r.v.number)}</td><td>${fdate(r.v.date)}</td><td>${n(r.v.total)}</td><td>${fdate(r.due)}</td><td>${n(r.paid)}</td><td>${n(r.rem)}</td><td class="${r.rem>0.005&&r.due<T?'over':''}">${st}</td></tr>`}).join('')||'<tr><td colspan=7>مفيش فواتير</td></tr>'}</table>
 <h3>حركة الحساب</h3><table><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr>${led||'<tr><td colspan=5>-</td></tr>'}</table>`};
window.shareStmt=()=>{const s=store(),a=s.customers.find(x=>x.id===stmtAcc);if(!a)return;const L=ledger(s,a.id),c=s.cfg||{};
 const t=`كشف حساب - ${c.company_ar||''}\nالعميل: ${a.name||''}\nإجمالي الفواتير: ${n(L.owed)}\nالمدفوع: ${n(L.paid)}\nالمتبقي: ${n(L.balance)} جنيه`;
 shareText(t)};
/* ===== اتأخر عليهم ===== */
function lateRows(S,owner,own){const T=TODAY();
 return(S.customers||[]).map(a=>{let L=null;try{L=ledger(S,a.id)}catch(e){}
  const odSum=L?L.overdue.reduce((x,r)=>x+r.rem,0):0;
  const odDays=L&&L.overdue.length?daysBetween(L.overdue[0].due,T):0;
  const vs=(S.visits||[]).filter(v=>v.customer_id===a.id).map(v=>v.date).sort();
  const lastV=vs.length?vs[vs.length-1]:null;const dv=lastV?daysBetween(lastV,T):null;
  return{a,owner,own,odSum,odDays,lastV,dv}})
 .filter(r=>r.odSum>0.005||r.dv==null||r.dv>30)
 .sort((a,b)=>(b.odSum-a.odSum)||((b.dv||999)-(a.dv||999)))}
window.lateWa=(id,amt)=>{const s=store();const a=(s.customers||[]).find(x=>x.id===id);
 if(!a)return;const c=s.cfg||{};
 const t=`مساء الخير${a.contact?' '+a.contact:''}، معك ${c.dist||''} من ${c.company_ar||''}.\nفضلاً تذكير بمتأخرات قيمتها ${n(amt)} جنيه على الحساب. نورتونا بالسداد ❤️`;
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};
V.late=async function(){const s=store();let rows=lateRows(s,'أنا',1);
 if(isAdmin()){await feed();(FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];if(S)rows=rows.concat(lateRows(S,r.name,0))})}
 let h='<h3>⏰ اتأخر عليهم ('+rows.length+')</h3><p class=hint>الجهات اللي عليها فلوس فاتت ميعادها، أو مزرناهاش من أكتر من ٣٠ يوم.</p>';
 if(isAdmin())h+='<p><button class="add sm" onclick="refreshFeed()">🔄 تحديث بيانات الفريق</button></p>';
 h+=rows.map(r=>'<div class="invrow vcard"><span class=no>'+(r.odSum>0?'💰':'🚶')+'</span><span class=m>'+tyB(r.a)+'<b>'+esc(r.a.name)+'</b>'+(r.own?'':' <small class=hint>· عند '+esc(r.owner)+'</small>')
  +(r.odSum>0?'<br><small class=over>متأخر '+n(Math.round(r.odSum))+' جنيه'+(r.odDays?' (أقدمها فايت من '+r.odDays+' يوم)':'')+'</small>':'')
  +'<br><small>'+(r.lastV?('آخر زيارة: '+fdate(r.lastV)+' (من '+r.dv+' يوم)'):'مفيش زيارة مسجلة')+'</small></span>'
  +'<span class=vbtns>'+(r.a.phone?'<button class="add sm" onclick="lateWaAny(\''+esc(r.a.id)+'\',\''+(r.uid||'')+'\','+Math.round(r.odSum)+')">واتساب</button>':'')
  +(r.own?'<button class="add sm" onclick="stmtFor('+r.a.id+')">كشف حساب</button>':'')+'</span></div>').join('')||'<p class=hint>مفيش متأخرين 🎉</p>';
 return h};
window.lateWaAny=(id,uid,amt)=>{let a=null,s=store();
 if(!uid)a=(s.customers||[]).find(x=>x.id==id);
 else{const S=FEED.data[uid];if(S)a=(S.customers||[]).find(x=>x.id==id)}
 if(!a)return;const c=s.cfg||{};
 const t=`مساء الخير${a.contact?' '+a.contact:''}، معك ${c.dist||''} من ${c.company_ar||''}.\nفضلاً تذكير بمتأخرات قيمتها ${n(amt)} جنيه على الحساب. نورتونا بالسداد ❤️`;
 window.open('https://wa.me/'+waPhone(a.phone)+'?text='+encodeURIComponent(t),'_blank')};
/* ===== الخطة الأسبوعية ===== */
V.plans=async function(){const s=store();
 if(isRep()){
  const me=myRepRow(s),areas=myAreas(s);
  if(!areas.length)return '<p class=hint>الأدمن لسه مسندش مناطق ليك. كلمه عشان يحدد مناطقك من شاشة المناديب.</p>';
  let h='<h3>🗺 خطتي الأسبوعية</h3><p class=hint>حدد بتزور أنهي مناطق كل يوم. الخطة بتظهر لك في «شغل النهاردة» وللأدمن عنده. دوس على المنطقة عشان تضيفها لليوم، ودوس عليها تاني تشيلها. ترتيب دوساتك هو ترتيب اليوم.</p>';
  DAYORD.forEach(wd=>{const sel=(s.plans||[]).filter(p=>p.weekday===wd&&(!me||p.rep_id===me.id)).sort((a,b)=>(a.order||0)-(b.order||0)).map(p=>p.area_id);
   h+='<div class=t13sec><h3>'+DAYS[wd]+'</h3><div>'+areas.map(a=>{const i=sel.indexOf(a.id);
    return '<button class="add sm '+(i>=0?'':'grey')+'" onclick="planToggle('+wd+','+a.id+')" style="margin:2px">'+(i>=0?(i+1)+'. ':'')+esc(a.name)+'</button>'}).join('')+'</div></div>'});
  return h}
 /* الأدمن: عرض خطط المناديب */
 await feed();
 let h='<h3>🗺 الخطط الأسبوعية للمناديب</h3><p class=hint>كل مندوب بيظبط خطته من صفحته، وانت بتشوفها هنا.</p><p><button class="add sm" onclick="refreshFeed()">🔄 تحديث</button></p>';
 (FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];
  if(!S){h+='<div class=t13sec><h3>'+esc(r.name||'')+'</h3><p class=hint>مفيش بيانات لسه</p></div>';return}
  const meR=(S.reps||[]).find(x=>x.uid===r.uid)||(S.reps||[])[0];
  h+='<div class=t13sec><h3>'+esc(r.name||'')+'</h3>';
  DAYORD.forEach(wd=>{const sel=(S.plans||[]).filter(p=>p.weekday===wd&&(!meR||p.rep_id==null||p.rep_id===meR.id)).sort((a,b)=>(a.order||0)-(b.order||0))
    .map(p=>{const ar=(S.areas||[]).find(a=>a.id===p.area_id);return ar?ar.name:'؟'});
   if(sel.length)h+='<p><b>'+DAYS[wd]+':</b> '+sel.map(esc).join(' ← ')+'</p>'});
  h+='</div>'});
 if(!(FEED.reps||[]).length)h+='<p class=hint>مفيش مناديب لسه. ضيفهم من شاشة المناديب.</p>';
 return h};
window.planToggle=(wd,aid)=>{const s=store();const me=myRepRow(s);const rid=me?me.id:null;
 const ex=(s.plans||[]).find(p=>p.weekday===wd&&p.area_id===aid&&(p.rep_id===rid||p.rep_id==null));
 if(ex){s.plans=s.plans.filter(p=>p!==ex);
  /* إعادة ترتيب الباقي */
  s.plans.filter(p=>p.weekday===wd&&(p.rep_id===rid||p.rep_id==null)).sort((a,b)=>(a.order||0)-(b.order||0)).forEach((p,i)=>p.order=i+1)}
 else{const mx=Math.max(0,...s.plans.filter(p=>p.weekday===wd&&(p.rep_id===rid||p.rep_id==null)).map(p=>p.order||0));
  s.plans.push({id:nid(s,'plans'),rep_id:rid,weekday:wd,area_id:aid,order:mx+1})}
 save(s);render()};
/* ===== ترتيب طريق النهاردة ===== */
window.t12route=async()=>{const box=document.getElementById('t12route');if(!box)return;box.innerHTML='<p class=hint>جاري الترتيب...</p>';
 const s=store(),T=TODAY(),wd=new Date().getDay();
 const me=myRepRow(s);
 const planAids=(s.plans||[]).filter(p=>p.weekday===wd&&(!me||p.rep_id==null||p.rep_id===me.id)).sort((a,b)=>(a.order||0)-(b.order||0)).map(p=>p.area_id);
 let cand=(s.customers||[]).filter(a=>planAids.includes(a.area_id));
 if(!cand.length)cand=[...new Set((s.visits||[]).filter(v=>!v.done&&v.next&&v.next<=T).map(v=>v.customer_id))].map(id=>(s.customers||[]).find(a=>a.id===id)).filter(Boolean);
 const pts=cand.filter(a=>a.lat);
 if(pts.length<2){box.innerHTML='<p class=hint>محتاج على الأقل عميلين ليهم موقع محفوظ في خطة النهارده. احفظ موقع العميل من الزيارة (زرار "احفظ كموقع العميل").</p>';return}
 let start=null;try{start=await new Promise((ok,no)=>{navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude}),()=>ok(null),{timeout:8000,maximumAge:60000})})}catch(e){}
 const R=6371000,rr=x=>x*Math.PI/180,dist=(a,b,c,d)=>{const h=Math.sin(rr(c-a)/2)**2+Math.cos(rr(a))*Math.cos(rr(c))*Math.sin(rr(d-b)/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(h)))};
 const order=[],pool=pts.slice();let curp=start?{lat:start.lat,lng:start.lng}:pool[0];
 if(!start)order.push(pool.shift());
 while(pool.length){let bi=0,bd=1e18;pool.forEach((p,i)=>{const d=dist(curp.lat,curp.lng,p.lat,p.lng);if(d<bd){bd=d;bi=i}});
  const nx=pool.splice(bi,1)[0];order.push(nx);curp=nx}
 let prev=start,total=0;const legs=order.map(p=>{const d=prev?dist(prev.lat,prev.lng,p.lat,p.lng):0;total+=d;prev=p;return{p,d}});
 box.innerHTML='<div class=panel><b>🧭 ترتيب مقترح ('+(total>=1000?(total/1000).toFixed(1)+' كم':total+' م')+')</b>'
  +legs.map((l,i)=>'<div class=t13row><span class=g>'+(i+1)+'. <b>'+esc(l.p.name)+'</b>'+(l.d?' <small class=hint>+'+(l.d>=1000?(l.d/1000).toFixed(1)+' كم':l.d+' م')+'</small>':'')+'</span><a class="add sm grey lnk" href="'+mapUrl(l.p.lat,l.p.lng)+'" target=_blank rel=noopener>📍</a></div>').join('')+'</div>'};
/* ===== التارجت (الأدمن) ===== */
V.targets=async function(){const s=store(),m0=month;await feed();
 const rows=(FEED.reps||[]).map(r=>{const meRow=(s.reps||[]).find(x=>x.uid===r.uid);const S=FEED.data[r.uid];
  const sales=S?(S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).reduce((t,v)=>t+v.total,0):0;
  const tgt=meRow?(s.targets||[]).find(t=>t.rep_id===meRow.id&&t.month===m0):null;
  return{r,meRow,sales,tgt}});
 let h='<h3>🎯 التارجت الشهري</h3><p>الشهر: <input type=month value="'+m0+'" onchange="month=this.value;render()"> <button class="add sm" onclick="refreshFeed()">🔄 تحديث</button></p>';
 h+='<p class=hint>التارجت بالقيمة (جنيه) لكل مندوب. بيوصل للمندوب تلقائي وبيظهر له في صفحته.</p>';
 h+='<table><tr><th>المندوب</th><th>تارجت '+m0+'</th><th>مبيعاته</th><th>٪</th></tr>'+rows.map(x=>{
  const pct=x.tgt&&x.tgt.amount?Math.round(100*x.sales/x.tgt.amount):null;
  return '<tr><td>'+esc(x.r.name||'')+'</td><td>'+(x.meRow?'<input type=number min=0 step=100 value="'+(x.tgt?x.tgt.amount:'')+'" style="width:110px" onchange="tgtSet('+x.meRow.id+',\''+m0+'\',this.value)">':'<span class=hint>مش متزامن</span>')+'</td><td>'+n(Math.round(x.sales))+'</td><td>'+bar(pct)+'</td></tr>'}).join('')+'</table>';
 if(!rows.length)h+='<p class=hint>مفيش مناديب لسه.</p>';
 /* تارجت المناطق (مجمع من العملاء -> المركز -> المنطقة) */
 const zoneSales={};const all2=[{S:store()}].concat((FEED.reps||[]).map(r=>({S:FEED.data[r.uid]}))).filter(x=>x.S);
 all2.forEach(x=>{const S=x.S;const cZ={};const aZ={};(S.areas||[]).forEach(a=>{aZ[a.id]=a.zone_id});(S.customers||[]).forEach(a=>{cZ[a.id]=aZ[a.area_id]});
  (S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).forEach(v=>{const zid=cZ[v.customer_id];if(zid)zoneSales[zid]=(zoneSales[zid]||0)+v.total})});
 h+='<h3>🎯 تارجت المناطق ('+m0+')</h3>';
 (s.govs||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0)).forEach(g=>{const zs=zonesOfGov(s,g.id);if(!zs.length)return;
  h+='<h3 style="font-size:14px;margin:8px 0 2px">'+esc(g.name)+'</h3><table><tr><th>المنطقة</th><th>التارجت</th><th>مبيعاتها</th><th>٪</th></tr>'
  +zs.map(z=>{const sl=zoneSales[z.id]||0;const pct=z.target?Math.round(100*sl/z.target):null;
   return '<tr><td>'+esc(z.name)+'</td><td><input type=number min=0 step=500 value="'+(z.target||'')+'" placeholder="0" style="width:110px" onchange="zoneTgt('+z.id+',this.value)"></td><td>'+n(Math.round(sl))+'</td><td>'+bar(pct)+'</td></tr>'}).join('')+'</table>'});
 return h};
window.tgtSet=async(repId,m0,amount)=>{const s=store();amount=+amount||0;
 let t=(s.targets||[]).find(t=>t.rep_id===repId&&t.month===m0);
 if(amount<=0){s.targets=s.targets.filter(x=>x!==t)}
 else if(t)t.amount=amount;else s.targets.push({id:nid(s,'targets'),rep_id:repId,month:m0,amount});
 save(s);await pushMaster();render()};
/* ===== المناديب (الأدمن) ===== */
V.team=async function(){const s=store();await feed();
 let h='';
 /* طلبات الحذف المستنية */
 const pend=[];
 (FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];if(!S)return;(S.delreqs||[]).filter(q=>q.status==='pending').forEach(q=>pend.push({rep:r,q}))});
 if(pend.length){h+='<div class=t13sec><h3>🗑 طلبات حذف العملاء ('+pend.length+')</h3>'
  +pend.map(({rep,q})=>'<div class="invrow vcard"><span class=no>🗑</span><span class=m><b>'+esc(q.name)+'</b> <span class=tag>'+esc(rep.name||'')+'</span><br><small>السبب: '+esc(q.reason||'-')+'</small></span><span class=vbtns><button class="add sm" onclick="reqResolve(\''+rep.uid+'\','+q.id+',true)">موافقة (مسح)</button><button class="add sm grey" onclick="reqResolve(\''+rep.uid+'\','+q.id+',false)">رفض</button></span></div>').join('')+'</div>'}
 /* إنشاء مندوب */
 h+='<div class=t13sec><h3>➕ إنشاء حساب مندوب</h3><p class=hint>بيتعمل له حساب دخول (إيميل + باسورد) ونسخة جاهزة فيها المناطق والمنتجات. الباسورد قوله له انت، ومينفعش تشوفه تاني.</p>'
 +'<form onsubmit="repCreate(event)"><input name=name placeholder="اسم المندوب" required><input name=email type=email placeholder="الإيميل" required dir=ltr><input name=pw type=text placeholder="كلمة سر مؤقتة (6+ حروف)" required dir=ltr><button class=add>إنشاء</button></form></div>';
 /* القائمة */
 h+='<div class=t13sec><h3>الفريق ('+(FEED.reps||[]).length+')</h3>';
 h+=(FEED.reps||[]).map(r=>{const S=FEED.data[r.uid];const meRow=(s.reps||[]).find(x=>x.uid===r.uid);
  const nC=S?(S.customers||[]).length:0;
  let owed=0;if(S)try{owed=(S.customers||[]).reduce((t,a)=>t+ledger(S,a.id).balance,0)}catch(e){}
  const myZoneIds=meRow?(meRow.zones||[]):[];
  return '<div class=t13sec><h3>'+esc(r.name||'')+' '+(r.disabled?'<span class=tag style="background:#ed313e;color:#fff">موقوف</span>':'')+'</h3>'
  +'<p><small dir=ltr>'+esc(r.email||'')+'</small><br><small class=hint>'+nC+' عميل · مديونيات '+n(Math.round(owed))+' جنيه'+(r.lastSync?' · آخر حفظ '+fdate(r.lastSync.slice(0,10)):'')+(r.migrated===false?' · <b class=over>لسه ما اتنقلش للنسخة الجديدة</b>':'')+'</small></p>'
  +'<p><button class="add sm grey" onclick="repRename(\''+r.uid+'\',\''+esc(r.name||'').replace(/'/g,'')+'\')">✎ تعديل الاسم</button> '
  +(r.disabled?'<button class="add sm" onclick="repEnable(\''+r.uid+'\')">تشغيل الحساب</button>':'<button class="add sm grey" onclick="repDisable(\''+r.uid+'\',\''+esc(r.name||'').replace(/'/g,'')+'\')">إيقاف الحساب</button>')+' '
  +'<button class="add sm grey" onclick="repTransfer(\''+r.uid+'\',\''+esc(r.name||'').replace(/'/g,'')+'\')">🔁 نقل الشغل</button></p>'
  +'<details><summary>مناطق '+esc(r.name||'')+' ('+myZoneIds.length+')</summary><div style="padding:6px 0">'
  +(s.govs||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0)).map(g=>{const zs=zonesOfGov(s,g.id);return zs.length?'<div style="margin:4px 0"><small class=hint>'+esc(g.name)+':</small> '+zs.map(z=>'<button class="add sm '+(myZoneIds.includes(z.id)?'':'grey')+'" style="margin:2px" onclick="repZoneToggle(\''+r.uid+'\','+z.id+')">'+esc(z.name)+'</button>').join('')+'</div>':''}).join('')
  +'</div></details></div>'}).join('')||'<p class=hint>مفيش مناديب لسه.</p>';
 h+='</div>';
 return h};
window.repCreate=async e=>{e.preventDefault();const f=new FormData(e.target);
 try{const nuid=await cloudCreateRep(String(f.get('name')).trim(),String(f.get('email')).trim(),String(f.get('pw')).trim());
  const s=store();s.reps.push({id:nid(s,'reps'),uid:nuid,name:String(f.get('name')).trim(),zones:[],active:true});save(s);
  alert('تم إنشاء حساب المندوب ✅');await feed(true);render()}catch(x){alert((x&&x.message)||x)}};
window.repRename=async(uid,name)=>{const nm2=prompt('اسم المندوب:',name);if(!nm2||!nm2.trim())return;
 await cloudRenameRep(uid,nm2.trim());
 const s=store();const row=(s.reps||[]).find(x=>x.uid===uid);if(row)row.name=nm2.trim();save(s);
 await pushMaster();await feed(true);render()};
window.repDisable=async(uid,name)=>{if(!confirm('إيقاف حساب "'+name+'"؟ مش هيقدر يدخل، وبياناته كلها هتفضل موجودة.'))return;
 await cloudSetDisabled(uid,true);await feed(true);render()};
window.repEnable=async uid=>{await cloudSetDisabled(uid,false);await feed(true);render()};
window.repZoneToggle=async(uid,zid)=>{const s=store();let row=(s.reps||[]).find(x=>x.uid===uid);
 if(!row){row={id:nid(s,'reps'),uid,name:(FEED.reps.find(r=>r.uid===uid)||{}).name||'',zones:[],active:true};s.reps.push(row)}
 row.zones=row.zones||[];
 if(row.zones.includes(zid))row.zones=row.zones.filter(x=>x!==zid);else row.zones.push(zid);
 save(s);await pushMaster();await feed(true);render()};
window.reqResolve=async(uid,qid,ok)=>{const r=(FEED.reps||[]).find(x=>x.uid===uid)||{};
 if(ok&&!confirm('الموافقة هتمسح العميل ده من قائمة "'+(r.name||'المندوب')+'" نهائي. متابعة؟'))return;
 try{await withRepState(uid,S=>{S.delreqs=S.delreqs||[];const q=S.delreqs.find(x=>x.id===qid);
  if(!q||q.status!=='pending')throw new Error('الطلب اتعامل فيه قبل كده');
  if(ok)S.customers=(S.customers||[]).filter(a=>a.id!==q.customer_id&&normNm(a.name)!==normNm(q.name));
  q.status=ok?'approved':'rejected';q.resolved_at=new Date().toISOString()});
  alert(ok?'تم ✅ اتمسح العميل من قائمة '+(r.name||'المندوب'):'تم رفض الطلب')}catch(x){alert((x&&x.message)||x)}
 await feed(true);render()};
/* نقل شغل مندوب لمندوب */
window.repTransfer=async(uid,name)=>{const others=(FEED.reps||[]).filter(r=>r.uid!==uid);
 if(!others.length)return alert('محتاج حساب المندوب الجديد يكون موجود الأول. اعمله من فورم الإنشاء فوق.');
 const menu=others.map((r,i)=>(i+1)+') '+(r.name||'مندوب')+' ('+(r.email||'')+')').join('\n');
 const pick=prompt('نقل عملاء ومديونيات "'+name+'" لمين؟ اكتب الرقم:\n'+menu);if(pick==null)return;
 const t=others[Number(pick)-1];if(!t)return alert('الرقم ده مش صح');
 if(!confirm('هننسخ عملاء "'+name+'" وأرصدة مديونياتهم وزياراتهم الجاية لـ "'+(t.name||'')+'".\nفواتير وتاريخ "'+name+'" هتفضل زي ما هي باسمه في حسابه. متأكد؟'))return;
 let Sold;try{Sold=await cloudRepFetch(uid)}catch(e){return alert('مش قادر أقرا بيانات "'+name+'": '+(e&&e.message))}
 if(!Sold)return alert('مفيش بيانات محفوظة للمندوب ده');
 let Tn;try{Tn=await cloudRepFetch(t.uid)}catch(e){return alert('مش قادر أقرا بيانات المندوب الجديد: '+(e&&e.message))}
 if(!Tn)return alert('نسخة المندوب الجديد مش جاهزة. خليه يدخل التطبيق مرة الأول.');
 for(const k of['customers','invoices','visits','payments','plans'])Tn[k]=Tn[k]||[];
 const s=store();
 /* المناطق تتسند للمندوب الجديد */
 const tRow=(s.reps||[]).find(x=>x.uid===t.uid),fRow=(s.reps||[]).find(x=>x.uid===uid);
 if(tRow&&fRow){tRow.zones=[...new Set([...(tRow.zones||[]),...(fRow.zones||[])])]}
 /* العملاء: نسخ بدون تكرار بالاسم */
 const amap={};let moved=0,skipped=0;
 (Sold.customers||[]).forEach(a=>{if(Tn.customers.some(x=>normNm(x.name)===normNm(a.name))){skipped++;return}
  const na=Object.assign({},a,{id:nid(Tn,'customers')});amap[a.id]=na.id;Tn.customers.push(na);moved++});
 /* المديونية: فاتورة رصيد مرحّل */
 let debtTot=0,debtCnt=0;
 (Sold.customers||[]).forEach(a=>{if(amap[a.id]==null)return;let bal=0;try{bal=ledger(Sold,a.id).balance}catch(e){}
  if(bal>0.005){debtTot+=bal;debtCnt++;
   Tn.invoices.push({id:nid(Tn,'invoices'),number:'ترحيل-'+a.id,date:TODAY(),at:new Date().toISOString(),customer_id:amap[a.id],rep_id:null,rep_name:name,dist:'',terms:null,discount:0,subtotal:r2(bal),total:r2(bal),note:'رصيد مرحّل من حساب '+name,tr:1,items:[]})}});
 /* الزيارات الجاية والخطة */
 let mv=0;(Sold.visits||[]).filter(v=>!v.done&&v.next&&v.next>=TODAY()&&amap[v.customer_id]!=null).forEach(v=>{
  Tn.visits.push(Object.assign({},v,{id:nid(Tn,'visits'),customer_id:amap[v.customer_id]}));mv++});
 Tn.plans=(Sold.plans||[]).map(p=>({id:nid(Tn,'plans'),rep_id:p.rep_id,weekday:p.weekday,area_id:p.area_id,order:p.order}));
 try{await cloudRepSave(t.uid,Tn)}catch(e){return alert('النقل ما تمش: '+(e&&e.message))}
 /* شيل العملاء المنقولين من نسخة القديم (الفواتير والتاريخ يفضلوا) */
 try{Sold.customers=(Sold.customers||[]).filter(a=>amap[a.id]==null);await cloudRepSave(uid,Sold)}catch(e){console.warn(e)}
 save(s);
 alert('✅ اتنقل شغل "'+name+'" لـ "'+(t.name||'')+'":\n'+moved+' عميل'+(skipped?' ('+skipped+' اتخطوا لأنهم موجودين باسمهم)':'')+'\n'+debtCnt+' رصيد مرحّل بقيمة '+n(Math.round(debtTot))+' جنيه\n'+mv+' زيارة جاية والخطة الأسبوعية');
 if(confirm('عايز توقف حساب "'+name+'" دلوقتي؟ (دخوله هيتمنع وبياناته هتفضل ليك)')){try{await cloudSetDisabled(uid,true)}catch(e){alert(e&&e.message)}}
 await feed(true);render()};
/* ===== التقرير (الأدمن) ===== */
V.report=async function(){const s=store(),m0=month;await feed();
 const rows=[{name:'أنا (المكتب)',uid:'',S:store()}];
 (FEED.reps||[]).forEach(r=>{const S=FEED.data[r.uid];if(S)rows.push({name:r.name,uid:r.uid,S})});
 let totS=0,totP=0;
 const rrows=rows.map(x=>{const sales=(x.S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).reduce((t,v)=>t+v.total,0);
  const pays=(x.S.payments||[]).filter(p=>String(p.date).slice(0,7)===m0).reduce((t,p)=>t+p.amount,0);
  totS+=sales;totP+=pays;
  const meRow=(s.reps||[]).find(rr=>rr.uid===x.uid);
  const tgt=meRow?(s.targets||[]).find(t=>t.rep_id===meRow.id&&t.month===m0):null;
  return{name:x.name,sales,pays,tgt:tgt?tgt.amount:0}});
 /* حسب العميل (مدمج) */
 const byC={};
 rows.forEach(x=>{(x.S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0).forEach(v=>{
  const k=x.uid+'|'+v.customer_id;const a=(x.S.customers||[]).find(c=>c.id===v.customer_id);
  byC[k]=byC[k]||{name:a?a.name:'(محذوف)',owner:x.name,sales:0};byC[k].sales+=v.total})});
 const crows=Object.values(byC).sort((a,b)=>b.sales-a.sales).slice(0,20);
 /* التغطية: مخطط (من التصنيف والتكرار) مقابل فعلي (الزيارات المسجلة في الشهر) */
 const clsAgg={A:[0,0],B:[0,0],C:[0,0]};
 const covRows=rows.map(x=>{const S=x.S;let pl=0,ac=0;
  (S.customers||[]).forEach(a=>{const f=freqOf(S,a.cls);pl+=f;const c=['A','B','C'].includes(a.cls)?a.cls:'B';clsAgg[c][0]+=f});
  const cids=new Set((S.customers||[]).map(a=>a.id));
  (S.visits||[]).filter(v=>String(v.date).slice(0,7)===m0&&cids.has(v.customer_id)).forEach(v=>{ac++;const a=(S.customers||[]).find(c2=>c2.id===v.customer_id);const c=a&&['A','B','C'].includes(a.cls)?a.cls:'B';clsAgg[c][1]++});
  return{name:x.name,pl,ac}});
 const tyAgg={};Object.keys(TY).forEach(t=>tyAgg[t]=[0,0]);
 rows.forEach(x=>{const S=x.S;const cmap={};(S.customers||[]).forEach(a=>{cmap[a.id]=a;const t=TY[a.type]?a.type:'pharmacy';tyAgg[t][0]+=freqOf(S,a.cls)});
  (S.visits||[]).filter(v=>String(v.date).slice(0,7)===m0).forEach(v=>{const a=cmap[v.customer_id];if(a){const t=TY[a.type]?a.type:'pharmacy';tyAgg[t][1]++}})});
 const covHtml=`<h3>🚶 التغطية: مخطط مقابل فعلي (${m0})</h3><table><tr><th>المندوب</th><th>مخطط</th><th>فعلي</th><th>٪</th></tr>
 ${covRows.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.pl}</td><td>${x.ac}</td><td>${bar(x.pl?Math.round(100*x.ac/x.pl):null)}</td></tr>`).join('')}</table>
 <h3>التغطية حسب التصنيف</h3><table><tr><th>الفئة</th><th>مخطط</th><th>فعلي</th><th>٪</th></tr>
 ${['A','B','C'].map(c=>`<tr><td>${clsBadge({cls:c})}</td><td>${clsAgg[c][0]}</td><td>${clsAgg[c][1]}</td><td>${bar(clsAgg[c][0]?Math.round(100*clsAgg[c][1]/clsAgg[c][0]):null)}</td></tr>`).join('')}</table>
 <h3>التغطية حسب نوع الجهة</h3><table><tr><th>النوع</th><th>مخطط</th><th>فعلي</th><th>٪</th></tr>
 ${Object.keys(TY).map(t=>`<tr><td>${TY[t]}</td><td>${tyAgg[t][0]}</td><td>${tyAgg[t][1]}</td><td>${bar(tyAgg[t][0]?Math.round(100*tyAgg[t][1]/tyAgg[t][0]):null)}</td></tr>`).join('')}</table>`;
 return `<p>الشهر: <input type=month value="${m0}" onchange="month=this.value;render()"> <button class="add sm noprint" onclick="window.print()">طباعة</button></p>
 <div class=cards><div class=card>مبيعات الشهر<b>${n(Math.round(totS))}</b></div><div class=card>المحصّل<b>${n(Math.round(totP))}</b></div></div>
 <h3>حسب المندوب</h3><table><tr><th>المندوب</th><th>التارجت</th><th>مبيعات</th><th>تحصيلات</th><th>٪</th></tr>
 ${rrows.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.tgt?n(x.tgt):'-'}</td><td>${n(Math.round(x.sales))}</td><td>${n(Math.round(x.pays))}</td><td>${bar(x.tgt?Math.round(100*x.sales/x.tgt):null)}</td></tr>`).join('')}</table>
 ${covHtml}
 <h3>أكبر الجهات مبيعًا (الشهر)</h3><table><tr><th>الجهة</th><th>عند</th><th>مبيعات</th></tr>
 ${crows.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.owner)}</td><td>${n(Math.round(x.sales))}</td></tr>`).join('')||'<tr><td colspan=3>مفيش مبيعات الشهر ده</td></tr>'}</table>`};
/* ===== الإعدادات ===== */
V.settings=async function(){const s=store(),c=s.cfg||{};
 let h='';
 if(isAdmin()){h+='<h3>بيانات الشركة (هيدر الفاتورة وكشف الحساب)</h3><form onsubmit="cfgSave(event)">'
  +'<input name=company_ar placeholder="اسم الشركة (عربي)" value="'+esc(c.company_ar||'')+'"><input name=company_en placeholder="اسم الشركة (إنجليزي)" value="'+esc(c.company_en||'')+'">'
  +'<input name=cr placeholder="السجل التجاري س.ج" value="'+esc(c.cr||'')+'"><input name=tax placeholder="البطاقة الضريبية ب.ض" value="'+esc(c.tax||'')+'">'
  +'<input name=address placeholder="العنوان" value="'+esc(c.address||'')+'"><input name=dist placeholder="اسم الموزع" value="'+esc(c.dist||'')+'">'
  +'<label class=fl>اسم صاحب الشركة (للترحيب)<input name=ownername value="'+esc(c.ownername||'')+'"></label>'
  +'<label class=fl>مدة السداد الافتراضية (يوم)<input name=terms type=number min=0 value="'+(c.terms!=null?c.terms:30)+'"></label>'
  +'<label class=fl>رقم الفاتورة التالي<input name=invno type=number min=1 value="'+(c.invno||1)+'"></label>'
  +'<label class=fl>تكرار زيارة فئة A في الشهر<input name=freqA type=number min=1 max=20 value="'+((c.freq&&+c.freq.A>0)?c.freq.A:4)+'"></label>'
  +'<label class=fl>تكرار زيارة فئة B في الشهر<input name=freqB type=number min=1 max=20 value="'+((c.freq&&+c.freq.B>0)?c.freq.B:2)+'"></label>'
  +'<label class=fl>تكرار زيارة فئة C في الشهر<input name=freqC type=number min=1 max=20 value="'+((c.freq&&+c.freq.C>0)?c.freq.C:1)+'"></label>'
  +'<button class=add>حفظ وبعت للمناديب</button></form>'
  +'<h3>اللوجو</h3><div class=panel>'+(c.logo?'<img src="'+c.logo+'" style="max-height:64px"><br>':'<p class=hint>مفيش لوجو. ارفع صورة صغيرة (هتظهر في الفاتورة).</p>')
  +'<input type=file accept="image/*" onchange="logoSet(this)">'+(c.logo?' <button class="add sm grey" onclick="logoDel()">مسح اللوجو</button>':'')+'</div>'}
 else h+='<p class=hint>بيانات الشركة والأسعار بيتحكم فيها الأدمن بس.</p>';
 h+=(window.cloudPanel?cloudPanel():'');
 h+='<h3>كلمة السر</h3><div class=panel><input id=pw1 type=password placeholder="كلمة سر جديدة (6+ حروف)" dir=ltr autocomplete=new-password> <button class=add onclick="pwChange()">تغيير</button></div>';
 h+='<h3>نسخة احتياطية</h3><div class=panel><button class=add onclick="backupDl()">⬇ تنزيل نسخة احتياطية (JSON)</button></div>';
 return h};
window.cfgSave=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 Object.assign(s.cfg,{company_ar:f.company_ar||'',company_en:f.company_en||'',cr:f.cr||'',tax:f.tax||'',address:f.address||'',dist:f.dist||'',ownername:f.ownername||'',terms:f.terms===''?30:Number(f.terms),invno:Number(f.invno)||1,freq:{A:+f.freqA||4,B:+f.freqB||2,C:+f.freqC||1}});
 save(s);await pushMaster();alert('اتحفظ ✅');render()};
window.logoSet=inp=>{const f=inp.files&&inp.files[0];if(!f)return;const rd=new FileReader();
 rd.onload=async()=>{const s=store();s.cfg.logo=String(rd.result);save(s);await pushMaster();render()};
 rd.readAsDataURL(f)};
window.logoDel=async()=>{const s=store();s.cfg.logo='';save(s);await pushMaster();render()};
window.pwChange=async()=>{const v=($('#pw1')||{}).value||'';if(v.length<6)return alert('كلمة السر لازم 6 حروف أو أكتر');
 try{await cloudChangePw(v);alert('اتغيرت كلمة السر ✅')}catch(x){alert((x&&x.message)||x)}};
window.backupDl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([localStorage.getItem(KEY2)||'{}'],{type:'application/json'}));a.download='salesflow-v2-'+TODAY()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},400)};
/* ===== boot ===== */
window.boot=async()=>{
 try{WHO={name:await cloudMyName()}}catch(e){WHO={name:''}}
 try{const s=store();const b=document.getElementById('brand');if(b&&s.cfg&&s.cfg.company_ar)b.textContent=s.cfg.company_ar}catch(e){}
 cur=(location.hash||'').slice(1);if(!cur)cur=isRep()?'home':'dash';
 await render()};
