/* جسم مولد بيانات الديمو الكبيرة — بيتنفّذ جوه صفحة البرنامج (عنده emptyState/nid/r2/auditBooks)
   الهدف: 3,000 مريض · ~6,000 فاتورة على آخر 6 شهور · كل الشاشات فيها بيانات · بوابة الدفاتر صفر مشاكل */
 const s=emptyState();
 try{ARR.forEach(function(k){if(!Array.isArray(s[k]))s[k]=[]})}catch(e){}
 /* --- مولّد أرقام شبه عشوائي ثابت (نفس النتيجة كل مرة) --- */
 let _seed=20261221;
 const rnd=()=>{_seed=(_seed*1664525+1013904223)>>>0;return _seed/4294967296};
 const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
 const pick=a=>a[Math.floor(rnd()*a.length)];
 const pad=n=>String(n).padStart(2,'0');
 /* --- التواريخ: آخر 6 شهور لحد النهارده --- */
 const NOW=new Date(); NOW.setHours(12,0,0,0);
 const DS=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const T0=DS(NOW);
 const addD=(d,n)=>{const x=new Date(d.getTime());x.setDate(x.getDate()+n);return x};
 const START=addD(NOW,-182);            /* ~6 شهور */
 const SPAN=182;
 const dayAt=k=>DS(addD(START,k));       /* k من 0..SPAN */
 const anyDay=()=>dayAt(ri(0,SPAN));
 const back=(n)=>{const d=addD(NOW,-n);return DS(d)};
 s.cfg=s.cfg||{};
 s.cfg.name='مستشفى النحاس التخصصي';
 s.cfg.address='الشهداء، المنوفية — شارع المركز الصحي، بجوار الإدارة الصحية';
 s.cfg.phone='01023909945';
 s.cfg.footer='شكراً لثقتكم في مستشفى النحاس التخصصي';
 s.cfg.openDate='2026-01-01';
 s.cfg.ui={font:'cairo',size:100,theme:'nahhas',dark:false,density:'comfort'};
 s.cfg.invno=1;s.cfg.fileno=1;s.cfg.shieldSeq=1;
 s.banks=[{id:1,name:'الخزينة الرئيسية',kind:'cash',opening:12000000,active:1},
          {id:2,name:'البنك الأهلي المصري',kind:'bank',opening:8000000,active:1},
          {id:3,name:'بنك مصر — حساب الرواتب',kind:'bank',opening:2500000,active:1}];
 s.clinics=[{id:1,name:'الباطنة'},{id:2,name:'الجراحة'},{id:3,name:'الأطفال'},{id:4,name:'النساء والتوليد'},
  {id:5,name:'العظام'},{id:6,name:'الأسنان'},{id:7,name:'الأنف والأذن'},{id:8,name:'القلب والأوعية'}];
 s.departments=[{id:1,name:'المعمل'},{id:2,name:'الأشعة'},{id:3,name:'الصيدلية'},{id:4,name:'العناية المركزة'},
  {id:5,name:'الاستقبال'},{id:6,name:'العمليات'},{id:7,name:'الداخلي'},{id:8,name:'الطوارئ'}];
 s.costCenters=[{id:1,name:'العيادات',kind:'clinic'},{id:2,name:'القسم الداخلي',kind:'inpatient'},
  {id:3,name:'العناية المركزة',kind:'inpatient'},{id:4,name:'غرفة العمليات',kind:'or'},
  {id:5,name:'الطوارئ',kind:'er'},{id:6,name:'المعمل',kind:'lab'},{id:7,name:'الأشعة',kind:'rad'},
  {id:8,name:'الصيدلية',kind:'pharm'},{id:9,name:'الإدارة',kind:'admin'},{id:10,name:'المطبخ',kind:'support'},
  {id:11,name:'المغسلة',kind:'support'}];
 s.expCats=[{id:1,name:'مرتبات وأجور',fixed:0},{id:2,name:'مستلزمات طبية',fixed:0},{id:3,name:'أدوية',fixed:0},
  {id:4,name:'كهرباء ومياه',fixed:1},{id:5,name:'إيجار',fixed:1},{id:6,name:'صيانة',fixed:0},
  {id:7,name:'نقل وانتقالات',fixed:0},{id:8,name:'مصاريف إدارية',fixed:1},{id:9,name:'مصاريف أخرى',fixed:0}];
 s.payers=[{id:1,name:'شركة مصر للتأمين',cover:60},{id:2,name:'نقابة الأطباء',cover:50},
  {id:3,name:'شركة النيل للبترول',cover:70},{id:4,name:'التأمين الصحي الشامل',cover:80},
  {id:5,name:'شركة الشرق للبتروكيماويات',cover:65}];
 /* ===== الخدمات: 40 خدمة موزعة على العيادات والأقسام ===== */
 const SV=[
  ['كشف باطنة',1,150,'عيادات'],['استشارة جراحة',2,250,'عيادات'],['كشف أطفال',3,120,'عيادات'],
  ['كشف نساء وتوليد',4,200,'عيادات'],['كشف عظام',5,180,'عيادات'],['كشف أسنان',6,150,'عيادات'],
  ['كشف أنف وأذن',7,170,'عيادات'],['كشف قلب',8,220,'عيادات'],
  ['تحليل دم شامل',1,180,'تحاليل'],['وظائف كبد',1,220,'تحاليل'],['وظائف كلى',1,200,'تحاليل'],
  ['سكر صائم',1,60,'تحاليل'],['صورة دم كاملة CBC',1,120,'تحاليل'],['هرمونات الغدة',1,320,'تحاليل'],
  ['تحليل بول',1,80,'تحاليل'],['مزرعة دم',1,350,'تحاليل'],['فيروسات كبد B و C',1,400,'تحاليل'],
  ['أشعة سينية',2,200,'أشعة'],['سونار بطن',2,350,'أشعة'],['أشعة مقطعية',2,900,'أشعة'],
  ['رسم قلب ECG',8,180,'أشعة'],['إيكو قلب',8,600,'أشعة'],['أشعة تلفزيونية للحوامل',4,300,'أشعة'],
  ['عملية استئصال زائدة',2,9000,'عمليات'],['عملية فتق',2,7500,'عمليات'],['عملية مرارة بالمنظار',2,14000,'عمليات'],
  ['عملية قيصرية',4,12000,'عمليات'],['تجبير كسر',5,3500,'عمليات'],['منظار ركبة',5,11000,'عمليات'],
  ['إقامة غرفة عادية',2,600,'إقامة'],['إقامة غرفة خاصة',2,1100,'إقامة'],['إقامة عناية مركزة',2,2200,'إقامة'],
  ['جلسة تنفس',1,300,'خدمات'],['حشو أسنان',6,400,'عيادات'],['خلع ضرس',6,500,'عيادات'],
  ['تنظير معدة',1,2500,'عمليات'],['جلسة علاج طبيعي',5,250,'خدمات'],['تخطيط سمع',7,300,'خدمات'],
  ['ولادة طبيعية',4,6000,'عمليات'],['تطعيم أطفال',3,100,'خدمات']];
 s.services=SV.map((x,i)=>({id:i+1,name:x[0],clinic:x[1],price:x[2],cat:x[3],cc:0}));
 /* 0.36.217: كل خدمة على قسمها — كشف/استشارة/أسنان → العيادات · أشعة → الأشعة · تحاليل → المعمل ·
    عمليات → غرفة العمليات · إقامة → القسم الداخلي · الباقي → العيادات/الإدارة.
    من غير كده كشوف الأقسام تطلع «غير مصنّف» ١٠٠٪. */
 try{
  const _cc={};(s.costCenters||[]).forEach(c=>_cc[c.name]=c.id);
  s.services.forEach(sv=>{
   const cat=String(sv.cat||''),nm=String(sv.name||'');
   if(cat==='عمليات')sv.cc=_cc['غرفة العمليات'];
   else if(cat==='تحاليل')sv.cc=_cc['المعمل'];
   else if(cat==='أشعة')sv.cc=_cc['الأشعة'];
   else if(cat==='إقامة')sv.cc=_cc['القسم الداخلي'];
   else if(cat==='عيادات')sv.cc=_cc['العيادات'];
   else if(/تطعيم|تنفس|علاج طبيعي|سمع/.test(nm))sv.cc=_cc['العيادات'];
   else sv.cc=_cc['الإدارة'];
  });
 }catch(e){}
 /* ===== الدكاترة: 30 دكتور على 8 عيادات ===== */
 const DOCN=['أحمد سمير','منى عبد الله','خالد إبراهيم','هالة فتحي','عمر مصطفى','سارة حسن','طارق عبد العال',
  'ياسمين كامل','ماجد عبد الله','نيفين رشدي','شريف مدحت','رانيا أشرف','علاء الدين مصطفى','أمينة طارق',
  'حسام الدين فؤاد','بسمة كمال','وائل صبري','لمياء فؤاد','إسلام جابر','دينا ياسر','زياد مختار','غادة شعبان',
  'عصام الدين حسن','مروة صابر','مصطفى عبد الفتاح','هبة الله سامي','سيد عبد الهادي','نادية فتحي','رامي ناصر','آية خالد'];
 const SPEC={1:'باطنة',2:'جراحة عامة',3:'أطفال',4:'نساء وتوليد',5:'عظام',6:'أسنان',7:'أنف وأذن',8:'قلب وأوعية'};
 s.doctors=DOCN.map((n,i)=>{const cl=1+(i%8);return {id:i+1,name:'د. '+n,spec:SPEC[cl],clinic:cl,
  phone:'0100'+String(2000000+i*37).slice(-7),deleted:false}});
 /* دكاترة تخدير */
 s.doctors.push({id:31,name:'د. هالة منصور',spec:'تخدير',clinic:0,phone:'01001111111',deleted:false});
 s.doctors.push({id:32,name:'د. عمرو شاكر',spec:'تخدير',clinic:0,phone:'01002222222',deleted:false});
 /* ===== المرضى: 3,000 مريض بأسماء عربية متنوعة ===== */
 const M1=['محمد','أحمد','محمود','مصطفى','علي','حسن','حسين','إبراهيم','خالد','عمر','يوسف','سيد','طارق','شريف','كريم','عمرو','وليد','رامي','أيمن','هشام','عبد الرحمن','صلاح','جمال','سامي','مجدي','نبيل','فتحي','عاطف','رضا','بهاء'];
 const F1=['فاطمة','عائشة','منى','سارة','هدى','نورا','إيمان','دينا','ريهام','شيماء','بسمة','هبة','مريم','سلمى','ياسمين','غادة','لمياء','مروة','صفاء','آية','رانيا','أمينة','سعاد','نجاة','سميرة','نادية','وفاء','إسراء','أميرة','دعاء'];
 const FAM=['عبد الرحمن','السيد','حسن','إبراهيم','محمود','كامل','عبد الله','عمر','سعيد','فؤاد','رمضان','شعبان','أنور','شريف','عاطف','علي','زكي','الشريف','الطنطاوي','عبد الغني','مرسي','بطرس','حنا','منصور','عبد الهادي','راغب','نصر','عطية','سليم','الدين','الجندي','الشرقاوي','البدري','العدل','الصياد','الشامي','قنديل','الديب','عبد العال','النجار'];
 const GOVS=['المنوفية','الغربية','القليوبية','الدقهلية','كفر الشيخ','البحيرة','الجيزة','القاهرة','الشرقية','بني سويف','الفيوم','المنيا'];
 const MARKAZ=['الشهداء','شبين الكوم','منوف','أشمون','قويسنا','الباجور','تلا','بركة السبع','السادات','ميت غمر'];
 const usedN={};
 const mkName=(i)=>{
  for(let k=0;k<200;k++){
   const female=rnd()<0.5;
   const n=(female?pick(F1):pick(M1))+' '+pick(FAM)+(rnd()<0.35?(' '+pick(FAM)):'');
   const key=n+'#'+(i%7);
   if(!usedN[key]||k>150){usedN[key]=1;return n}
  }
  return pick(M1)+' '+pick(FAM)+' '+(i+1);
 };
 s.patients=[];
 for(let i=1;i<=3000;i++){
  const female=rnd()<0.5;
  const created=DS(addD(START,-ri(0,700)));
  s.patients.push({id:i,no:'P-'+String(1000+i),name:mkName(i),
   phone:'01'+pick(['0','1','2','5'])+String(10000000+ri(0,89999999)).slice(0,8),
   nid:String(2+ri(1,9))+String(700101+ri(0,250000)).slice(0,6)+String(10000+ri(0,89999)),
   gov:GOVS[i%GOVS.length],markaz:MARKAZ[i%MARKAZ.length],sex:female?'أنثى':'ذكر',
   birth:(1945+ri(0,55))+'-'+pad(ri(1,12))+'-'+pad(ri(1,28)),
   blood:pick(['A+','O+','B+','AB+','O-','A-','B-']),marital:female?(pick(['متزوج','أعزب','مطلق'])):(pick(['متزوج','أعزب'])),
   nation:'مصري',docs:[],notes:'',created:created});
 }
 /* ===== الأصناف: 200 صنف بسعر شراء واحد ثابت لكل صنف ===== */
 const IN_BASE=[['باراسيتامول 500 مجم','علبة',18,30],['أموكسيسيلين 500','علبة',42,70],['أمبول ديكلوفيناك','أمبول',9,18],
  ['محلول ملح 0.9%','كيس',12,22],['سرنجة 5 سم','علبة',35,55],['شاش طبي','رول',14,25],['قفازات معقمة','علبة',48,80],
  ['مضاد حيوي وريد','فيال',65,110],['مسكن أقراص','شريط',7,15],['قطن طبي','كيس',11,20],
  ['كانيولا 22','علبة',55,90],['مطهر موضعي','زجاجة',26,45],['أمبول فيتامين ب','أمبول',6,12],['محلول جلكوز 5%','كيس',13,24],
  ['لاصق جروح','علبة',20,35],['كمامة طبية','علبة',30,50],['محبس ثلاثي','قطعة',8,16],['شريط ضغط','قطعة',40,70],
  ['أنبوبة تحليل دم','علبة',38,65],['كاشف سكر','علبة',120,200],['أنبوبة أشعة','علبة',60,100],
  ['مخدر موضعي','فيال',45,80],['خيط جراحي','علبة',70,120],['رباط ضاغط','رول',22,40],
  ['مصل معالجة جفاف','كيس',15,28],['قطرة عين','زجاجة',19,35],['مرهم حروق','أنبوبة',28,50],
  ['أمبول أتروبين','أمبول',10,20],['أمبول أدينالين','أمبول',12,24],['محلول رينجر','كيس',14,26]];
 const SUFFIX=['500 مجم','250 مجم','1 جم','2 مل','5 مل','10 مل','كبير','صغير','معقم','عادي','أطفال','كبار'];
 const items=[];
 for(let i=0;i<200;i++){
  const b=IN_BASE[i%IN_BASE.length];
  const v=Math.floor(i/IN_BASE.length);
  const nm=v===0?b[0]:(b[0]+' — '+SUFFIX[v%SUFFIX.length]);
  const bump=1+(v*0.15);
  items.push({id:900+i,name:nm,unit:b[1],buy:r2(b[2]*bump),sell:r2(b[3]*bump),min:ri(5,25),qty:0});
 }
 s.items=items;
 const itemById=id=>items.find(x=>x.id===id);
 /* ===== الموردين: 40 مورد ===== */
 const SUPN=['شركة النيل للمستلزمات الطبية','مؤسسة الشفاء للأدوية','شركة الدلتا للمستحضرات','مخازن الأمل الطبية',
  'شركة القاهرة للأجهزة','مؤسسة الرحمة للتوريدات','شركة سيجما فارما','شركة ميديكا إيجيبت','مؤسسة النور الطبية',
  'شركة فارما أوفرسيز','شركة الأندلس للمستلزمات','مؤسسة الحكمة للأدوية','شركة إكسبريس ميديكال','شركة بايون للتحاليل',
  'مؤسسة الصفا للتوريدات','شركة مصر الحديثة للأجهزة','شركة أورينت ميديكال','مؤسسة الوفاء الطبية','شركة هيومان كير',
  'شركة سمارت ميديكال','مؤسسة الرازي للأدوية','شركة جلاكسو للتوريدات','شركة نوفارتس إيجيبت','شركة فايزر الشرق',
  'مؤسسة الطب الحديث','شركة المتحدون للمستلزمات','شركة الرواد الطبية','مؤسسة الأمانة للتوريدات','شركة تكنو ميد',
  'شركة لاب تك للتحاليل','مؤسسة الشرق للأدوية','شركة الحرمين للتوريدات','شركة ميد لاين','مؤسسة السلام الطبية',
  'شركة الفتح للمستلزمات','شركة النخبة للأجهزة','مؤسسة الهلال للتوريدات','شركة كير بلس','شركة بيو ميد','مؤسسة الأطباء للتوريدات'];
 s.suppliers=SUPN.map((n,i)=>({id:i+1,name:n,phone:'010'+String(30000000+i*113).slice(0,8),
  email:'',address:pick(['القاهرة','الجيزة','المنوفية','الإسكندرية','طنطا']),
  termsDays:pick([0,15,30,45,60]),termsType:'credit',currency:'EGP',
  creditLimit:ri(20,80)*10000,openBal:0,code:'SUP-'+String(101+i),deleted:false}));
 /* ===== المشتريات: أوامر شراء + استلام + حركة وارد بنفس السعر ===== */
 let mvid=0;
 const mkMove=(o)=>{mvid++;s.moves.push(Object.assign({id:5000+mvid,at:o.date+' 09:00',by:'أمين المخزن'},o))};
 let poId=0,recId=0;
 const bought={};
 const buy=(date,lines,sup)=>{
  poId++;recId++;
  const supplier=sup||ri(1,40);
  const o={id:poId,no:'PO-'+String(2000+poId),supplier:supplier,date:date,status:'received',dateRecv:date,
   items:lines.map(l=>{const it=itemById(l[0]);return {item:l[0],name:it.name,qty:l[1],price:it.buy}})};
  o.total=r2(o.items.reduce((t,i)=>t+i.qty*i.price,0));
  s.purchases.push(o);
  const rec={id:recId,po:o.id,poId:o.id,supplier:supplier,date:date,invNo:'PINV-'+String(7000+recId),invDate:date,
   lines:o.items.map(i=>({item:i.item,name:i.name,qty:i.qty,price:i.price})),amount:o.total,by:'أمين المخزن',at:date+' 10:00'};
  s.poRecvs.push(rec);
  o.items.forEach(i=>{bought[i.item]=(bought[i.item]||0)+i.qty;
   mkMove({item:i.item,type:'in',qty:i.qty,date:date,cost:i.price,why:'استلام أمر شراء '+o.no,
    refKind:'poRecv',refId:rec.id,note:'استلام أمر شراء '+o.no})});
  return o;
 };
 for(let b=0;b<8;b++){
  const lines=items.slice(b*25,(b+1)*25).map(it=>[it.id,ri(200,600)]);
  buy(dayAt(ri(0,10)),lines,b+1);
 }
 for(let mo=0;mo<6;mo++){
  for(let k=0;k<9;k++){
   const lines=[];
   for(let j=0;j<5;j++){const it=pick(items);lines.push([it.id,ri(80,400)])}
   buy(dayAt(Math.min(SPAN,mo*30+ri(1,27))),lines);
  }
 }
 const usedQ={};
 for(let k=0;k<1400;k++){
  const it=pick(items);
  const have=(bought[it.id]||0)-(usedQ[it.id]||0);
  if(have<20)continue;
  const q=Math.min(ri(3,35),Math.floor(have*0.5));
  if(q<1)continue;
  usedQ[it.id]=(usedQ[it.id]||0)+q;
  /* 0.36.352: كل حركة ليها بيان مكتوب — «بلا مستند» تبقى استثناء مش القاعدة */
  {const _dp=pick(['العيادات','الداخلي','الطوارئ','المعمل','العمليات','العناية']);
   mkMove({item:it.id,type:'out',qty:q,date:anyDay(),cost:it.buy,why:'صرف قسم — '+_dp,
    note:'صرف قسم '+_dp+' — طلب صرف داخلي',refKind:'issue',refId:ri(1,8)})}
 }
 items.forEach(it=>{it.qty=r2((bought[it.id]||0)-(usedQ[it.id]||0))});
 /* ===== الفواتير: 6,000 فاتورة على آخر 6 شهور ===== */
 let invId=0,payId=0,compId=0,retId=0;
 const CLINIC_OF_SVC={};
 s.services.forEach(sv=>{CLINIC_OF_SVC[sv.name]=sv.clinic});
 const INVN=6000;
 for(let i=0;i<INVN;i++){
  const p=s.patients[ri(0,s.patients.length-1)];
  const d=dayAt(Math.min(SPAN,Math.floor(i*SPAN/INVN)+ri(0,1)));
  const nLines=1+ri(0,3);
  const lines=[];
  /* 0.36.217: بند العملية مش بيتحط عشوائي في فاتورة كشف — العمليات بتتفوتر في فاتورة لوحدها (تحت).
     من غير كده العمليات كانت بتاخد ٨٥٪ من الإيراد وأقسام العيادات/المعمل/الأشعة تطلع فتافيت. */
  const pickSvc=()=>{let sv=pick(s.services),g=0;while(String(sv.cat||'')==='عمليات'&&g++<10)sv=pick(s.services);return sv};
  for(let k=0;k<nLines;k++){
   const sv=pickSvc();
   if(lines.some(l=>l.name===sv.name))continue;
   lines.push({name:sv.name,price:sv.price,qty:1,sid:sv.id});
  }
  if(!lines.length)lines.push({name:'كشف باطنة',price:150,qty:1,sid:1});
  const isIns=(i%4===0);
  const payer=isIns?ri(1,5):0;
  const cover=isIns?(s.payers.find(x=>x.id===payer)||{cover:60}).cover:0;
  const sub=r2(lines.reduce((t,l)=>t+l.price*l.qty,0));
  const compShare=isIns?r2(sub*cover/100):0;
  const tot=sub;
  const patShare=r2(tot-compShare);
  const mode=ri(0,9);
  let paid=patShare;
  if(mode>=6&&mode<=8)paid=r2(patShare*0.5);
  if(mode===9)paid=0;
  if(mode===5)paid=r2(patShare*0.75);
  invId++;
  const v={id:invId,no:'INV-'+String(3000+invId),patient:p.id,date:d,
   clinic:CLINIC_OF_SVC[lines[0].name]||0,items:lines,disc:0,vat:0,compShare:compShare,cover:cover,
   paid:paid,payer:isIns?payer:'cash',payerId:isIns?payer:0,
   payerName:isIns?((s.payers.find(x=>x.id===payer)||{}).name||''):'',
   by:'الاستقبال',created:Date.now()-((INVN-i)*3600000)};
  s.invoices.push(v);
  v.paid=0; /* 0.36.205: السندات هي مصدر المدفوع — مش عمود على الفاتورة (يمنع العدّ المزدوج) */
  if(paid>0){
   payId++;
   s.pays.push({id:payId,no:'RCP-'+String(4000+payId),invoice:v.id,amt:paid,date:d,
    at:pad(ri(9,20))+':'+pad(ri(0,59)),method:rnd()<0.15?'bank':'cash',by:'الاستقبال',patient:p.id});
  }
  if(isIns&&i%7===0){compId++;s.compPays.push({id:compId,payer:payer,date:d,amt:r2(compShare*0.6),by:'الحسابات'})}
 }
 /* سندات تحصيل إضافية على فواتير قديمة (سداد جزئي لاحق) */
 for(let i=0;i<1600;i++){
  try{window.__idxReset()}catch(e){}
  const v=pick(s.invoices);
  const due=r2(invDue(s,v));
  if(due<50)continue;
  payId++;
  const amt=r2(Math.min(due,r2(due*(rnd()<0.5?1:0.5))));
  const d=v.date;
  s.pays.push({id:payId,no:'RCP-'+String(4000+payId),invoice:v.id,amt:amt,date:d,at:pad(ri(9,20))+':'+pad(ri(0,59)),
   method:rnd()<0.2?'bank':'cash',by:'الاستقبال',patient:v.patient});
 }
 /* ===== مرتجعات على فواتير لسه عليها باقي ===== */
 let ri2=0;
 /* المرتجعات على فواتير نقدية بس — عشان حصة الجهة ما تخلقش مدين على ٢١٠٥ */
 const cand=s.invoices.filter(v=>+v.compShare===0&&invDue(s,v)>100);
 for(let i=0;i<Math.min(400,cand.length);i+=1){
  try{window.__idxReset()}catch(e){}
  const v=cand[i*2%cand.length];
  if(!v||invDue(s,v)<=50)continue;
  const due=r2(invDue(s,v));
  const amt=r2(Math.min(due,r2(v.items[0].price*ri(1,2))));
  if(!(amt>0))continue;
  retId++;
  const r={id:retId,inv:v.id,patient:v.patient,date:v.date,at:pad(ri(9,19))+':'+pad(ri(0,59)),
   items:[{name:v.items[0].name,qty:1,price:amt}],amt:amt,
   reason:pick(['الدواء غير مناسب','الخدمة لم تُؤدَّ','خطأ في التسجيل','تكرار فاتورة']),by:'الصيدلية',created:Date.now()};
  s.returns.push(r);
 }
 s.returns.forEach(r=>{try{applyRetCredit(s,r.patient)}catch(e){}});
 try{window.__idxReset()}catch(e){}
 /* ===== الموظفين: 400 موظف ===== */
 const JOBS=[['طبيب مقيم',14000,2000],['طبيب أخصائي',20000,3000],['استشاري',28000,4000],
  ['ممرض/ة',6500,800],['فني معمل',6000,700],['فني أشعة',6200,700],['صيدلي',9000,1200],
  ['محاسب',7500,900],['موظف استقبال',5500,600],['أمين مخزن',5800,600],['عامل نظافة',4200,400],
  ['سائق إسعاف',5200,500],['أخصائي تغذية',7000,800],['مهندس صيانة',8000,900],['مدير إداري',15000,2000]];
 const EF=['أحمد','محمود','مصطفى','سيد','هشام','عمرو','كريم','شريف','هالة','سارة','منى','نورا','إيمان','دعاء','هدى','بسمة','رامي','طارق','وليد','أيمن'];
 /* 0.36.218: توزيع واقعي على الأقسام الإدارية — التمريض الأكبر، الإدارة الأقل.
    كل موظف بياخد قسمه الإداري (adept) + تخصص + رقم قومي + عقد + طريقة أجر + حالة. */
 const EMP_MIX=[
  ['ممرض/ة',6500,800,88,'التمريض',['باطنة','جراحة','عناية','حضانات','عمليات']],
  ['ممرض حضانات',6600,800,7,'الحضانات والعناية',['حضانات','عناية أطفال']],
  ['فني معمل',6000,700,22,'المعمل',['تحاليل','مناعة','ميكروبيولوجي']],
  ['فني أشعة',6200,700,18,'الأشعة',['أشعة تشخيصية','رنين','مقطعية']],
  ['صيدلي',9000,1200,16,'الصيدلية',['صيدلة إكلينيكية','تحضير']],
  ['طبيب مقيم',14000,2000,34,'الأطباء',['باطنة','أطفال','جراحة','نساء وتوليد','عظام']],
  ['طبيب أخصائي',20000,3000,18,'الأطباء',['قلب','أشعة','تخدير','مسالك']],
  ['استشاري',28000,4000,8,'الأطباء',['باطنة','جراحة','قلب']],
  ['محاسب',7500,900,14,'الحسابات والمالية',['حسابات','خزينة','مطالبات']],
  ['موظف استقبال',5500,600,18,'العيادات الخارجية والاستقبال',['استقبال','حجز']],
  ['أمين مخزن',5800,600,10,'المخازن والمشتريات',['مخازن','مشتريات']],
  ['عامل خدمات',4200,400,22,'الخدمات المعاونة',['نظافة','نقل مرضى']],
  ['سائق إسعاف',5200,500,5,'الخدمات المعاونة',['إسعاف']],
  ['أخصائي تغذية',7000,800,6,'التغذية',['تغذية علاجية']],
  ['مهندس صيانة',8000,900,8,'الصيانة',['كهرباء','تكييف','أجهزة طبية']],
  ['مدير إداري',15000,2000,6,'الإدارة العليا',['إدارة']],
  ['أخصائي موارد بشرية',9000,1100,6,'الموارد البشرية',['توظيف','شؤون عاملين']],
  ['فني تعقيم',5000,500,7,'التعقيم CSSD',['تعقيم']],
  ['عامل مغسلة',4200,400,7,'المغسلة',['غسيل']],
  ['فني عمليات',7000,800,9,'غرفة العمليات',['تمريض عمليات']],
  ['أمن',4800,500,10,'الأمن',['أمن بوابة','أمن داخلي']],
  ['أخصائي IT',9000,1000,4,'تكنولوجيا المعلومات',['شبكات','دعم فني']]];
 /* الأقسام الإدارية بنفس ترتيب ADMIN_DEPTS في app.js — والموظف بيتربط بالرقم */
 s.adminDepts=[{id:1,name:'الإدارة العليا',shift:'morning',from:'08:00',to:'14:00'},
  {id:2,name:'الموارد البشرية',shift:'morning',from:'08:00',to:'14:00'},
  {id:3,name:'الحسابات والمالية',shift:'morning',from:'08:00',to:'14:00'},
  {id:4,name:'الأطباء',shift:'morning',from:'08:00',to:'14:00'},
  {id:5,name:'التمريض',shift:'morning',from:'08:00',to:'14:00'},
  {id:6,name:'الصيدلية',shift:'morning',from:'08:00',to:'14:00'},
  {id:7,name:'المعمل',shift:'morning',from:'08:00',to:'14:00'},
  {id:8,name:'الأشعة',shift:'morning',from:'08:00',to:'14:00'},
  {id:9,name:'العيادات الخارجية والاستقبال',shift:'morning',from:'08:00',to:'14:00'},
  {id:10,name:'غرفة العمليات',shift:'morning',from:'08:00',to:'14:00'},
  {id:11,name:'التعقيم CSSD',shift:'morning',from:'08:00',to:'14:00'},
  {id:12,name:'الحضانات والعناية',shift:'evening',from:'14:00',to:'20:00'},
  {id:13,name:'التغذية',shift:'morning',from:'08:00',to:'14:00'},
  {id:14,name:'المغسلة',shift:'morning',from:'08:00',to:'14:00'},
  {id:15,name:'الخدمات المعاونة',shift:'morning',from:'08:00',to:'14:00'},
  {id:16,name:'الأمن',shift:'evening',from:'14:00',to:'20:00'},
  {id:17,name:'الصيانة',shift:'morning',from:'08:00',to:'14:00'},
  {id:18,name:'المخازن والمشتريات',shift:'morning',from:'08:00',to:'14:00'},
  {id:19,name:'تكنولوجيا المعلومات',shift:'morning',from:'08:00',to:'14:00'}];
 const _adId={};s.adminDepts.forEach(d=>_adId[d.name]=d.id);
 const EMP_PLAN=[];EMP_MIX.forEach(m=>{for(let k=0;k<m[3];k++)EMP_PLAN.push(m)});
 s.employees=[];
 EMP_PLAN.forEach((m,i)=>{
  const nm=(/طبيب|استشاري/.test(m[0])?'د. ':'')+pick(EF)+' '+pick(FAM);
  s.employees.push({id:i+1,name:nm,salary:m[1]+ri(-500,500),allow:m[2],
   active:(i+1)%37!==0,job:m[0],adept:_adId[m[4]]||0,spec:pick(m[5]),
   contract:(i%11===0?'temporary':(i%29===0?'training':'permanent')),
   payMethod:(m[4]==='الأطباء'?'percent':'salary'),
   natId:'2'+String(ri(10,99))+String(100000000000+i*7919).slice(0,12),
   hired:DS(addD(START,-ri(30,1400))),
   dept:ri(1,8),phone:'010'+String(40000000+i*97).slice(0,8)});
 });
 /* ===== المرتبات: 6 شهور ===== */
 const MONTHS=[];{const d=new Date(NOW.getFullYear(),NOW.getMonth()-5,1);
  for(let i=0;i<6;i++){const x=new Date(d.getFullYear(),d.getMonth()+i,1);MONTHS.push(x.getFullYear()+'-'+pad(x.getMonth()+1))}}
 MONTHS.forEach((m,idx)=>{
  const rows=s.employees.filter(e=>e.active).map(e=>({emp:e.id,name:e.name,base:e.salary,allow:e.allow,
   extra:rnd()<0.25?ri(100,1500):0,ded:rnd()<0.1?ri(50,400):0,advDed:0,other:0}));
  const p={id:idx+1,month:m,date:m+'-28',rows:rows,lock:true,draft:false,paid:false,by:'الحسابات'};
  s.payrolls.push(p);
 });
 /* صرف أول شهرين فقط من الخزينة */
 s.payrolls.slice(0,2).forEach(p=>{
  const tot=payTot(p);
  s.expenses.push({id:nid(s,'expenses'),date:p.date,at:'14:00',t:'صرف مرتبات شهر '+p.month,amt:tot,cat:1,cc:0,
   src:'payroll',ref:p.id,by:'الحسابات'});
  p.paid=true;p.paidAt=p.date;
 });
 /* ===== المصروفات: ثابتة شهريًا + متغيرة ===== */
 const FIX=[['إيجار المبنى',60000,5],['كهرباء ومياه',45000,4],['اتصالات وإنترنت',3500,8],
  ['مصاريف إدارية',8000,8],['تأمين المبنى',9000,9],['صيانة دورية',12000,6],
  ['نقل وانتقالات',6000,7],['مصاريف أخرى',4000,9]];
 FIX.forEach(f=>{MONTHS.forEach((m,i)=>{
  s.expenses.push({id:nid(s,'expenses'),date:m+'-05',at:'10:00',t:f[0]+' — '+m,amt:f[1]+ri(-500,500),cat:f[2],cc:9,by:'الحسابات'})})});
 /* 0.36.219: مصروفات يومية أصغر — كانت بتطلع أكبر من تحصيل اليوم فيبان «صافي الدرج» بالسالب */
 for(let i=0;i<200;i++){
  const cat=pick([2,2,3,3,6,7,9,4]);
  const nm={2:'مستلزمات طبية',3:'أدوية ومحاليل',6:'صيانة أجهزة',7:'نقل وانتقالات',9:'مصاريف أخرى',4:'كهرباء ومياه'}[cat];
  s.expenses.push({id:nid(s,'expenses'),date:anyDay(),at:pad(ri(9,18))+':00',
   t:nm+' — '+pick(['توريد','شراء','سداد','فاتورة'])+' '+ri(100,999),amt:ri(200,2600),cat:cat,cc:ri(1,11),by:'الحسابات'});
 }
 /* ===== سداد الموردين (مصروف + سند صرف مربوط) ===== */
 let supPayId=0;
 for(let i=0;i<60;i++){
  const sup=ri(1,40);
  const pos=s.purchases.filter(o=>+o.supplier===sup&&o.status==='received');
  if(!pos.length)continue;
  const amt=r2(pos.reduce((t,o)=>t+(+o.total||0),0)*0.25);
  if(!(amt>0))continue;
  supPayId++;
  const d=anyDay();
  const expId=nid(s,'expenses');
  s.expenses.push({id:expId,date:d,at:'12:00',t:'سداد لمورد — '+((s.suppliers.find(x=>x.id===sup)||{}).name||''),
   amt:amt,cat:0,cc:0,src:'supplierPay',ref:supPayId,adv:0,by:'الحسابات'});
  s.supPays.push({id:supPayId,no:'SPV-'+String(900+supPayId),date:d,at:d+' 12:00',supplier:sup,amt:amt,
   alloc:pos.slice(0,3).map(o=>({po:o.id,amt:r2((+o.total||0)*0.25)})),adv:0,method:'cash',chk:'',note:'',
   expId:expId,by:'الحسابات'});
 }
 /* ===== الأسرّة وغرف العمليات ===== */
 s.beds=[];let bid=0;
 [1,2,3,4].forEach(dept=>{for(let k=1;k<=12;k++){bid++;
  s.beds.push({id:bid,dept:dept,name:(dept===4?'ICU-':'')+String(100+dept*10+k)})}});
 s.ors=[{id:1,name:'غرفة عمليات 1'},{id:2,name:'غرفة عمليات 2'},{id:3,name:'غرفة عمليات 3'}];
 s.orCats=[{id:1,name:'جراحة عامة'},{id:2,name:'جراحة عظام'},{id:3,name:'نساء وتوليد'},{id:4,name:'مناظير'}];
 s.orOps=[['عملية استئصال زائدة',1,9000],['عملية فتق',1,7500],['استئصال مرارة بالمنظار',1,14000],
  ['تجبير كسر',2,3500],['منظار ركبة',2,11000],['عملية قيصرية',3,12000],['ولادة طبيعية',3,6000],
  ['تنظير معدة',4,2500],['تنظير قولون',4,4500],['تركيب شرائح',2,16000]]
  .map((x,i)=>({id:i+1,name:x[0],cat:x[1],price:x[2],hosp:60,doc:40}));
 /* ===== مواعيد العيادات: 9,000 موعد على 6 شهور ===== */
 const ST=['waiting','waiting','called','done','done','done','done','canceled'];
 let apId=0;
 for(let i=0;i<9000;i++){
  apId++;
  const k=Math.min(SPAN,Math.floor(i*SPAN/9000));
  const cl=ri(1,8);
  const docs=s.doctors.filter(d=>+d.clinic===cl);
  s.appts.push({id:apId,patient:s.patients[ri(0,2999)].id,clinic:cl,
   doctor:(docs.length?pick(docs):s.doctors[0]).id,date:dayAt(k),
   time:pad(ri(9,20))+':'+pick(['00','15','30','45']),status:pick(ST),by:'الاستقبال',
   created:Date.now()-(i*3600000)});
 }
 /* 0.36.218: كل دكتور ليه زيارات — اللي فاضي (تخدير/استشاريين مالهمش عيادة) بياخد زيارات كشف في فترة الديمو */
 try{
  const _has={};(s.appts||[]).forEach(a=>{if(a.status==='done')_has[+a.doctor]=(_has[+a.doctor]||0)+1});
  s.doctors.forEach(d=>{
   if(_has[+d.id])return;
   const cl=+d.clinic||1, n=25+ri(0,20);
   for(let j=0;j<n;j++){
    apId++;
    s.appts.push({id:apId,patient:s.patients[ri(0,2999)].id,clinic:cl,doctor:d.id,date:anyDay(),
     time:pad(ri(9,20))+':'+pick(['00','15','30','45']),status:'done',fee:ri(150,300),by:'الاستقبال',
     created:Date.now()-(j*3600000)});
   }
  });
 }catch(e){}
 /* مواعيد النهارده (طابور حقيقي) */
 for(let i=0;i<24;i++){
  apId++;
  const cl=ri(1,8);const docs=s.doctors.filter(d=>+d.clinic===cl);
  s.appts.push({id:apId,patient:s.patients[ri(0,2999)].id,clinic:cl,doctor:(docs.length?pick(docs):s.doctors[0]).id,
   date:T0,time:pad(9+Math.floor(i/3))+':'+pick(['00','20','40']),status:ST[i%ST.length],by:'الاستقبال',created:Date.now()});
 }
 /* ===== المعمل: 2,500 تحليل + الأشعة في الطلبات ===== */
 const LABT=[['صورة دم كاملة','تحاليل',120],['وظائف كبد','تحاليل',220],['وظائف كلى','تحاليل',200],
  ['سكر صائم','تحاليل',60],['تحليل بول','تحاليل',80],['مزرعة دم','تحاليل',350],
  ['هرمونات الغدة','تحاليل',320],['فيروسات كبد B و C','تحاليل',400],['صورة دم شامل','تحاليل',180]];
 let ltId=0;
 for(let i=0;i<2500;i++){
  ltId++;
  const t=pick(LABT);
  const st=pick(['ordered','sample','result','verified','verified','verified']);
  s.labTests.push({id:ltId,no:'LT-'+String(5000+ltId),patient:s.patients[ri(0,2999)].id,test:t[0],cat:t[1],
   date:anyDay(),status:st,result:(st==='result'||st==='verified')?(String(ri(40,160))+' — '+(rnd()<0.8?'طبيعي':'مرتفع')):'',
   by:'المعمل',doctor:s.doctors[ri(0,29)].id,price:t[2]});
 }
 /* ===== الطلبات (معمل/أشعة) ===== */
 const RADT=[['أشعة سينية',200],['سونار بطن',350],['أشعة مقطعية',900],['رسم قلب ECG',180],['إيكو قلب',600]];
 let ordId=0;
 for(let i=0;i<1800;i++){
  ordId++;
  const isRad=i%3===0;
  const it=isRad?pick(RADT):[pick(LABT)[0],pick(LABT)[2]];
  /* 0.36.219: حالات الطلبات زي البرنامج بالظبط — المعلقة والجاهزة في آخر يومين بس، والقديم خلص */
  const _od=anyDay();
  const _recent=(String(_od)>=DS(addD(NOW,-2)));
  const st=_recent?pick(['requested','requested','requested','done','ready','ready']):'done';
  s.orders.push({id:ordId,no:String(ordId),patient:s.patients[ri(0,2999)].id,kind:isRad?'rad':'lab',
   items:[{name:it[0],price:it[1],done:st==='done'}],date:_od,status:st,
   prio:rnd()<0.2?'urgent':'normal',invoiced:0,notes:'',at:pad(ri(8,20))+':00',by:'الاستقبال'});
 }
 /* ===== التنويم: 220 حالة ===== */
 for(let i=1;i<=220;i++){
  const adm=ri(0,SPAN);
  const days=ri(1,9);
  const active=(i<=18);
  /* 0.36.219: علامات حيوية مسجلة النهاردة لمعظم المنومين — 2-3 بس من غيرها عشان الرقم يبقى حقيقي */
  const _vit=[];
  if(active&&i>3){
   _vit.push({id:90000+i,date:DS(NOW),at:pad(ri(7,11))+':'+pad(ri(0,59)),by:'التمريض',
    temp:(36.4+rnd()*1.4).toFixed(1),bp:ri(105,140)+'/'+ri(65,90),pulse:String(ri(64,98)),
    resp:String(ri(14,22)),spo2:String(ri(94,99)),sugar:String(ri(90,160))});
  }
  s.admissions.push({id:i,patient:s.patients[ri(0,2999)].id,date:dayAt(Math.min(SPAN,adm)),
   status:active?'active':'discharged',bed:ri(1,s.beds.length),dept:ri(1,4),doctor:s.doctors[ri(0,29)].id,
   vitals:_vit,
   dateOut:active?'':dayAt(Math.min(SPAN,adm+days)),nights:days});
 }
 /* ===== العمليات: 520 عملية (≈٢.٩/يوم) — قسم العمليات يبقى ٣٥–٤٥٪ من الإيراد ===== */
 for(let i=1;i<=520;i++){
  const op=s.orOps[i%s.orOps.length];
  const doc=s.doctors[ri(0,29)];
  const price=r2(op.price*(1+(ri(-5,10)/100)));
  const hospPart=r2(price*op.hosp/100),docPart=r2(price-hospPart);
  s.surgeries.push({id:i,no:String(i),patient:s.patients[ri(0,2999)].id,date:anyDay(),
   time:pad(ri(8,18))+':00',cat:op.cat,catName:(s.orCats.find(c=>c.id===op.cat)||{}).name||'',
   opId:op.id,procedure:op.name,surgeon:doc.name,surgeonId:doc.id,
   anesth:s.doctors[30].name,anesthId:s.doctors[30].id,room:'OR-'+ri(1,3),team:'فريق التمريض',notes:'',
   status:i%9===0?'booked':'done',by:'الاستقبال',price:price,listPrice:op.price,hospPart:hospPart,docPart:docPart,
   priceAdj:0,feeMode:'split'});
 }
 /* ===== فاتورة لكل عملية (إيراد قسم العمليات من العمليات نفسها) ===== */
 const _svcByName=new Map();s.services.forEach(sv=>_svcByName.set(sv.name,sv));
 /* أسماء العمليات في قايمة العمليات مش دايمًا مطابقة لاسم الخدمة — بنربطها بأقرب خدمة عملية بالسعر
    عشان إيراد قسم العمليات يتصنّف وما يروحش «غير مصنّف». */
 const _orSvcs=s.services.filter(sv=>String(sv.cat||'')==='عمليات');
 const orSvcOf=x=>_svcByName.get(x.procedure)||_orSvcs.reduce((b,sv)=>Math.abs(sv.price-x.price)<Math.abs((b?b.price:1e9)-x.price)?sv:b,null);
 s.surgeries.filter(x=>x.status==='done').forEach(x=>{
  const sv=orSvcOf(x);
  invId++;
  const v={id:invId,no:'INV-'+String(3000+invId),patient:x.patient,date:x.date,clinic:0,
   items:[{name:x.procedure,price:x.price,qty:1,sid:sv?sv.id:0}],disc:0,vat:0,compShare:0,cover:0,paid:0,
   payer:'cash',payerId:0,payerName:'',by:'الاستقبال',created:Date.now()};
  s.invoices.push(v);
  if(rnd()<0.8){
   payId++;
   s.pays.push({id:payId,no:'RCP-'+String(4000+payId),invoice:v.id,amt:x.price,date:x.date,
    at:pad(ri(9,20))+':'+pad(ri(0,59)),method:rnd()<0.2?'bank':'cash',by:'الاستقبال',patient:x.patient});
  }
 });
 /* ===== المطالبات: 90 مطالبة من فواتير الشركات ===== */
 const insInv=s.invoices.filter(v=>+v.payerId>0);
 for(let i=1;i<=90;i++){
  const payer=1+((i-1)%5);
  const mine=insInv.filter(v=>+v.payerId===payer);
  if(!mine.length)continue;
  const chunk=mine.slice((i*7)%Math.max(1,mine.length-5),(i*7)%Math.max(1,mine.length-5)+ri(3,8));
  if(!chunk.length)continue;
  const items=chunk.map(v=>{const p=s.patients.find(x=>x.id===+v.patient)||{};
   return {invId:v.id,invNo:v.no,date:v.date,patient:p.name||'',total:invTotal(v),cover:+v.cover||0,
    claimAmt:r2(+v.compShare||0)}});
  const total=r2(items.reduce((t,x)=>t+x.claimAmt,0));
  const st=pick(['draft','submitted','approved','approved','paid']);
  const approved=(st==='approved'||st==='paid')?r2(total*0.9):null;
  s.claims.push({id:i,no:String(i),payer:payer,from:dayAt(0),to:dayAt(SPAN),date:anyDay(),status:st,items:items,
   total:total,approvedAmt:approved,deducted:approved!=null?r2(total-approved):0,
   paidAmt:st==='paid'?r2((approved||0)*0.8):0,notes:'',at:pad(ri(9,17))+':00',by:'الحسابات',
   approvedAt:approved!=null?dayAt(ri(0,SPAN)):''});
 }
 /* ===== درع النحاس: 120 عضوية ===== */
 for(let i=1;i<=120;i++){
  const p=s.patients[ri(0,2999)];
  const lvl=pick(['ge55','lt55','lt55c']);
  const price=lvl==='ge55'?1000:(lvl==='lt55c'?750:500);
  const jd=dayAt(ri(0,60));
  s.shieldBen.push({id:i,no:'DR-'+String(i).padStart(4,'0'),patient:p.id,org:'جمعية درع النحاس',name:p.name,
   level:lvl,price:price,chronic:lvl==='lt55c'?1:0,doc:'',joined:jd,
   ageAtJoin:lvl==='ge55'?ri(60,75):ri(30,55),status:'active',activatedAt:jd,pool:5000,used:0,
   approvedBy:'مدير المستشفى',by:'الاستقبال',created:Date.now()});
  s.shieldPays.push({id:i,ben:i,patient:p.id,amt:price,date:jd,at:'09:00',by:'الاستقبال'});
 }
 s.cfg.shieldSeq=121;
 /* ===== الموارد البشرية: إجازات · إضافي · جزاءات · بصمات · هيكل · مستندات ===== */
 for(let i=1;i<=180;i++){
  const e=pick(s.employees);const from=anyDay();
  const days=ri(1,7);
  s.leaves.push({id:i,emp:e.id,kind:pick(['annual','sick','unpaid','maternity']),from:from,
   to:DS(addD(new Date(from+'T00:00:00'),days)),days:days,note:'',status:pick(['approved','approved','pending']),
   by:'الموارد البشرية',created:Date.now()});
 }
 for(let i=1;i<=200;i++){
  const e=pick(s.employees);const hours=ri(1,5);const mult=hours>2?2:1.5;
  s.ot.push({id:i,emp:e.id,date:anyDay(),hours:hours,mult:mult,amt:r2((e.salary/240)*mult*hours),note:'',
   status:pick(['approved','approved','pending']),by:'الموارد البشرية',created:Date.now()});
 }
 for(let i=1;i<=80;i++){
  const e=pick(s.employees);
  s.pen.push({id:i,emp:e.id,kind:rnd()<0.7?'penalty':'bonus',date:anyDay(),amt:ri(50,600),
   reason:pick(['تأخير','غياب بدون إذن','مخالفة زي','مكافأة أداء']),status:'approved',
   by:'الموارد البشرية',created:Date.now()});
 }
 for(let i=1;i<=3000;i++){
  const e=pick(s.employees);const d=anyDay();
  s.attPunch.push({id:i,emp:e.id,date:d,time:pad(ri(6,10))+':'+pad(ri(0,59)),src:'manual',raw:'',
   by:'الحضور',at:d+' 23:00'});
 }
 s.units=[{id:1,name:'الإدارة العامة',parent:0,head:0,plan:0},{id:2,name:'الشئون الطبية',parent:1,head:0,plan:0},
  {id:3,name:'التمريض',parent:2,head:0,plan:0},{id:4,name:'المعامل',parent:2,head:0,plan:0},
  {id:5,name:'الأشعة',parent:2,head:0,plan:0},{id:6,name:'الشئون المالية',parent:1,head:0,plan:0},
  {id:7,name:'الموارد البشرية',parent:1,head:0,plan:0},{id:8,name:'المخازن والمشتريات',parent:6,head:0,plan:0}];
 for(let i=1;i<=200;i++){
  const e=pick(s.employees);
  s.empDocs.push({id:i,emp:e.id,kind:'other',req:'',title:pick(['صورة البطاقة','شهادة التخرج','شهادة خبرة','كارنيه النقابة']),
   no:'DOC-'+String(1000+i),from:'',to:'',by:'الموارد البشرية',at:anyDay()});
 }
 for(let i=1;i<=400;i++){
  const e=pick(s.employees);
  s.shiftAssign.push({id:i,emp:e.id,date:anyDay(),shift:ri(1,3),dept:ri(1,8),by:'التمريض',at:anyDay()});
 }
 /* ===== العهد (غير مخزنية — مفيش حركات مخزن) ===== */
 for(let i=1;i<=60;i++){
  const e=pick(s.employees);
  s.custody.push({id:i,no:'CU-'+String(100+i),date:anyDay(),at:anyDay()+' 09:00',kind:'asset',item:0,
   name:pick(['جهاز قياس ضغط','لابتوب','تليفون','أدوات مكتبية','جهاز تخطيط قلب','حقيبة إسعاف']),
   qty:1,holder:e.id,holderName:e.name,holderJob:e.job||'',value:ri(500,15000),note:'',status:'open',
   by:'المخازن',created:Date.now(),moveIds:[]});
 }
 /* ===== الجرد: 8 جردات مفتوحة (بدون فروق) ===== */
 for(let i=1;i<=8;i++){
  const its=items.slice(0,25).map(it=>({item:it.id,book:stockQty(s,it.id),actual:null,note:''}));
  s.counts.push({id:i,no:'ST-'+String(100+i),date:anyDay(),at:anyDay()+' 18:00',by:'أمين المخزن',
   scope:{kind:'all',cat:0,items:[]},freeze:false,note:'',status:'open',lines:its,created:Date.now()});
 }
 /* ===== طلبات عروض الأسعار والطلبات الداخلية ===== */
 for(let i=1;i<=25;i++){
  const its=[];
  for(let k=0;k<4;k++){const it=pick(items);its.push({item:it.id,name:it.name,qty:ri(50,300)})}
  const d=anyDay();
  s.rfqs.push({id:i,no:'RFQ-'+String(300+i),date:d,needBy:d,dueDate:d,
   suppliers:[ri(1,40),ri(1,40)],items:its,notes:'',status:pick(['open','open','closed']),by:'المشتريات',at:d+' 10:00'});
 }
 for(let i=1;i<=30;i++){
  const its=[];
  for(let k=0;k<3;k++){const it=pick(items);its.push({item:it.id,name:it.name,qty:ri(20,150)})}
  const d=anyDay();
  s.preqs.push({id:i,no:'PR-'+String(500+i),date:d,dept:pick(['العيادات','الداخلي','المعمل','الطوارئ','العمليات']),
   reason:'احتياج قسم',items:its,notes:'',status:pick(['pending','approved','approved']),by:'الأقسام',at:d+' 11:00'});
 }
 /* ===== الوجبات: قالب + 1,200 وجبة ===== */
 s.mealTpl=[{id:1,name:'إفطار عادي',kind:'breakfast',diet:'عادي',source:'مطبخ داخلي',price:40,cost:22},
  {id:2,name:'غداء عادي',kind:'lunch',diet:'عادي',source:'مطبخ داخلي',price:70,cost:40},
  {id:3,name:'عشاء عادي',kind:'dinner',diet:'عادي',source:'مطبخ داخلي',price:50,cost:28},
  {id:4,name:'وجبة سكري',kind:'lunch',diet:'سكري',source:'مطبخ داخلي',price:80,cost:45},
  {id:5,name:'وجبة قليلة الملح',kind:'lunch',diet:'قليل الملح',source:'مطبخ داخلي',price:75,cost:42}];
 for(let i=1;i<=1200;i++){
  const tp=pick(s.mealTpl);
  s.meals.push({id:i,patient:s.patients[ri(0,2999)].id,tpl:tp.id,kind:tp.kind,diet:tp.diet,date:anyDay(),qty:1,
   source:tp.source,price:tp.price,cost:tp.cost,bill:0,invoice:0,by:'المطبخ'});
 }
 /* ===== المساهمين والمجلس ===== */
 for(let i=1;i<=14;i++){
  const nm=pick(M1)+' '+pick(FAM);
  s.shareholders.push({id:i,name:nm,phone:'010'+String(50000000+i*131).slice(0,8),nid:'2'+String(800101+i*7),
   date:'2026-01-01',price0:1000,notes:'',active:1,deleted:false,created:Date.now()});
 }
 for(let i=1;i<=6;i++){
  const d=anyDay();
  s.bmMeetings.push({id:i,no:'BM-'+String(i).padStart(3,'0'),year:2026,type:'عادي',date:d,time:'11:00',
   place:'قاعة الاجتماعات',calledBy:'رئيس مجلس الإدارة',sec:'أمين المجلس',
   status:i<5?'approved':'draft',attend:[],created:Date.now(),
   memIds:s.shareholders.map(x=>x.id),quorumAt:{members:s.shareholders.length,needed:Math.floor(s.shareholders.length/2)+1},
   items:[{id:1,title:'اعتماد محضر الاجتماع السابق',kind:'disc',disc:'',text:'',for:0,against:0,abstain:0,result:''},
    {id:2,title:'اعتماد الميزانية',kind:'disc',disc:'',text:'',for:0,against:0,abstain:0,result:''}]});
 }
 /* ===== الأوصاف الوظيفية ===== */
 JOBS.slice(0,12).forEach((j,i)=>{
  s.jobDesc.push({id:i+1,title:j[0],unit:ri(1,8),reportsTo:'مدير القسم',purpose:'تنفيذ مهام القسم بكفاءة',
   duties:'• الالتزام بسياسات المستشفى\n• تسجيل البيانات بدقة\n• التعاون مع الفريق',
   quals:'مؤهل مناسب + خبرة سنتين',skills:'الحاسب الآلي · التواصل',notes:'',deleted:false,created:Date.now()});
 });
 /* ===== العهد النثرية ===== */
 s.petty=[{id:1,name:'عهدة الاستقبال',cap:20000},{id:2,name:'عهدة المشتريات',cap:50000}];
 for(let i=1;i<=40;i++){
  const pot=1+(i%2);const d=anyDay();
  s.pettyTx.push({id:i,pot:pot,date:d,at:d+' 10:00',kind:'feed',amt:ri(2000,8000),desc:'تغذية عهدة',by:'الحسابات'});
  s.pettyTx.push({id:40+i,pot:pot,date:d,at:d+' 15:00',kind:'expense',amt:ri(300,2000),
   desc:pick(['مستلزمات مكتبية','وقود','ضيافة','نقل']),by:'الحسابات'});
 }
 /* ===== فترات مقفولة + لوحة الشرف + روشتات ===== */
 MONTHS.slice(0,4).forEach((m,i)=>{s.periods.push({id:i+1,month:m,closed:true,closedAt:m+'-28T20:00:00',
  closedBy:'الحسابات'})});
 for(let i=1;i<=24;i++){
  const e=pick(s.employees);
  s.honor.push({id:i,month:MONTHS[ri(0,5)],emp:e.id,reason:'أداء متميز',by:'الموارد البشرية',at:anyDay()+' 12:00'});
 }
 for(let i=1;i<=600;i++){
  const lines=[];
  for(let k=0;k<ri(1,3);k++){const it=pick(items);
   lines.push({item:it.id,drug:it.name,dose:pick(['قرص','أمبول','كيس']),freq:pick(['كل 8 ساعات','كل 12 ساعة','مرة يوميًا']),
    days:ri(3,10),qty:ri(1,3)})}
  /* 0.36.219: أغلب الوصفات مصروفة، والباقي معلقة النهاردة — مش 600 روشتة معلقة */
  const _rxNew=(i%40===0);
  s.rxs.push({id:i,no:'RX-'+String(1000+i),patient:s.patients[ri(0,2999)].id,date:_rxNew?DS(NOW):anyDay(),
   status:_rxNew?'new':'dispensed',dispBy:_rxNew?'':'الصيدلي',
   lines:lines,by:'الطبيب',created:Date.now()});
 }
 /* ===== ضبط عدادات التسلسل + الحفظ + الفحص ===== */
 s._id=s._id||{};
 Object.keys(s).forEach(k=>{
  if(k==='_id'||k==='cfg'||k==='govs'||k==='_del')return;
  const v=s[k];
  if(Array.isArray(v)&&v.length){
   let mx=0;v.forEach(x=>{if(x&&+x.id>mx)mx=+x.id});
   s._id[k]=mx;
  }
 });
 s.cfg.invno=invId+1;s.cfg.fileno=s.patients.length+1;s.cfg.shieldSeq=s.shieldBen.length+1;
 /* الحالة أكبر من سعة localStorage — بناخد نسخة عبر JSON مباشرةً */
 const s2=JSON.parse(JSON.stringify(s));
 const M=accMap(s2);
 const mv=r2((s2.moves||[]).reduce((t,m)=>t+((+m.qty||0)*(+m.cost||0))*(m.type==='out'?-1:1),0));
 const iss=auditBooks(s2);
 const cnt={};
 Object.keys(s2).forEach(k=>{if(Array.isArray(s2[k])&&s2[k].length)cnt[k]=s2[k].length});
 return {state:s2,issues:iss.map(x=>x.k+': '+x.m),counts:cnt,
  cash:r2(accBalOf(M,accIdOf(s2,ACCC.cash))),
  bank:r2(accBalOf(M,accIdOf(s2,ACCC.bank))),
  stockLedger:r2(accBalOf(M,accIdOf(s2,ACCC.stock))),mvSum:mv,
  patDues:patDues(s2),patAr:r2(accBalOf(M,accIdOf(s2,ACCC.patAr))),
  patCredit:(function(){try{return patCreditOpen(s2)}catch(e){return null}})()};
