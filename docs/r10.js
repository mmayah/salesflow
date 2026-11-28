/* SalesFlow round 10: صلاحيات المندوب (الحذف للأدمن بس) + عملاء المناديب عند الأدمن.

   1) المندوب بيسجل بيانات بس: فواتير، زيارات، تحصيل، مرتجعات، عملاء.
      ممنوع عليه يمسح أو يلغي: زيارة، تحصيل، فاتورة (متقفل من r6)، مرتجع.
      وممنوع عليه حركة المخزون اليدوية وتسجيل البيع اليدوي (إضافة أو مسح).
      الأزرار بتتخبى من الشاشة، والدوال نفسها متقفولة لو حاول ينفذها بأي طريقة.
      الأدمن زي ما هو بالظبط.

   2) عملاء المندوب بيظهروا للأدمن: تاب العملاء عند الأدمن فيه قسم "عملاء المناديب"
      كل مندوب بقائمته (بتag باسم المندوب)، ولوحة التحكم فيها ملخص الفريق.
      الأدمن يقدر ينسخ عميل مندوب لقائمته، ويبعت عملاء من قائمته (أو منطقة كاملة) لمندوب.
      النسخ بين القوائم بيتم بمعرفات جديدة فمفيش تعارض أرقام.

   3) مسح العميل عند المندوب بطلب وموافقة: المندوب مايقدرش يمسح عميل من قائمته مباشرة.
      يبعت "طلب حذف" بسبب إجباري؛ الطلب بيتسجل في نسخة المندوب على السحابة (delreqs)
      والأدمن بيشوفه في تاب العملاء وتاب الفريق مع عداد أحمر على القائمة.
      الأدمن يوافق (العميل بيتمسح من قائمة المندوب) أو يرفض، والمندوب يشوف النتيجة عنده. */
(function(){
 if(typeof V==='undefined')return;
 const adminMode=()=>!!(window.cloudIsAdmin&&cloudIsAdmin());
 const repMode=()=>!!(window.isRep&&isRep());

 /* ========== 1) الحذف والإلغاء للأدمن بس ========== */
 window.denyRep=()=>{alert('دي من صلاحيات الأدمن بس. المندوب بيسجل البيانات (فواتير، زيارات، تحصيل، مرتجعات، عملاء)، لكن المسح والإلغاء وحركات المخزون والمبيعات اليدوية والأسعار والإعدادات للأدمن.');return false};

 /* قفل الدوال نفسها */
 const NO_DEL10={payments:1,sales:1,visits:1,accounts:1};
 const _del10=window.del;
 window.del=async(t,id)=>{if(repMode()&&NO_DEL10[t])return denyRep();return _del10(t,id)};
 const _add10=window.add;
 window.add=(e,t)=>{if(repMode()&&t==='sales'){if(e&&e.preventDefault)e.preventDefault();return denyRep()}return _add10(e,t)};
 if(window.visitDel){const _vd=window.visitDel;window.visitDel=id=>{if(repMode())return denyRep();return _vd(id)}}
 if(window.retDel){const _rd=window.retDel;window.retDel=id=>{if(repMode())return denyRep();return _rd(id)}}
 if(window.stockMove){const _sm=window.stockMove;window.stockMove=e=>{if(repMode()){if(e&&e.preventDefault)e.preventDefault();return denyRep()}return _sm(e)}}

 /* إخفاء الأزرار والفورمات من شاشات المندوب */
 if(V.visits){const _vv=V.visits;V.visits=function(){let h=_vv();if(!repMode())return h;
  return h.replace(/<button class=x onclick="visitDel\(\d+\)">×<\/button>/g,'')}}
 if(V.returns){const _vr=V.returns;V.returns=function(){let h=_vr();if(!repMode())return h;
  return h.replace(/<button class=x onclick="retDel\(\d+\)">×<\/button>/g,'')}}
 if(V.payments){const _vp=V.payments;V.payments=function(){let h=_vp();if(!repMode())return h;
  return h.replace(/<button class=x onclick="del\('payments',\d+\)">×<\/button>/g,'')}}
 if(V.sales){const _vs=V.sales;V.sales=function(){let h=_vs();if(!repMode())return h;
  h=h.replace(/<form onsubmit="add\(event,'sales'\)">[\s\S]*?<\/form>/,'<h3>المبيعات</h3><p class=hint>تسجيل البيع اليدوي من صلاحيات الأدمن بس. مبيعاتك سجلها بفاتورة من تاب الفواتير.</p>');
  return h.replace(/<button class=x onclick="del\('sales',\d+\)">×<\/button>/g,'')}}
 if(V.stock){const _vk=V.stock;V.stock=function(){let h=_vk();if(!repMode())return h;
  return h.replace(/<h3>إضافة مخزون<\/h3>\s*<form onsubmit="stockMove\(event\)">[\s\S]*?<\/form>/,'<h3>المخزون</h3><p class=hint>حركات المخزون اليدوية (توريد/صرف) من صلاحيات الأدمن بس. المخزون بيتحرك لوحده مع الفواتير والمرتجعات.</p>')}}

 /* ========== 3) طلب حذف عميل (مندوب) وموافقة الأدمن ========== */
 try{if(typeof TB!=='undefined'&&TB.indexOf('delreqs')<0)TB.push('delreqs')}catch(e){}
 const REQST={pending:'⏳ مستني موافقة الأدمن',approved:'✅ الأدمن وافق واتمسح',rejected:'❌ الأدمن رفض الطلب'};

 /* المندوب: زر طلب حذف بدل المسح المباشر + قائمة طلباته وحالتها */
 window.t10reqDel=id=>{
  if(!repMode())return;
  const s=store(),a=s.accounts.find(x=>x.id==id);if(!a)return;
  let reason=prompt('طلب حذف العميل "'+a.name+'".\nاكتب سبب الحذف (إجباري):','');
  if(reason===null)return;
  if(!String(reason).trim()){alert('لازم تكتب سبب الحذف عشان الطلب يتبعت للأدمن.');
   reason=prompt('سبب حذف "'+a.name+'" (إجباري):','');
   if(reason===null||!String(reason).trim())return}
  s.delreqs=s.delreqs||[];
  if(s.delreqs.find(r=>r.status==='pending'&&r.account_id==id)){alert('فيه طلب حذف للعميل ده مستني موافقة الأدمن بالفعل.');return}
  s.delreqs.push({id:nid(s,'delreqs'),account_id:id,name:a.name,reason:String(reason).trim(),at:new Date().toISOString(),status:'pending'});
  save(s);
  alert('اتبعت طلب الحذف للأدمن ✅\nالعميل هيتمسح من قائمتك لما الأدمن يوافق.');
  render()};
 if(V.accounts){const _vaR=V.accounts;V.accounts=function(){
  let h=_vaR();
  if(!repMode())return h;
  h=h.replace(/<td><button class=x onclick="del\('accounts',(\d+)\)">×<\/button><\/td>/g,'<td><button class="add sm grey" onclick="t10reqDel($1)">🗑 طلب حذف</button></td>');
  const reqs=((store().delreqs)||[]).slice().sort((a,b)=>b.id-a.id).slice(0,10);
  if(reqs.length)h+='<h3>طلبات الحذف بتاعتك</h3>'+reqs.map(r=>'<div class=invrow><span class=no>🗑</span><span class=m><b>'+e10(r.name)+'</b><br><small>'+e10(r.reason||'')+' - '+(r.at?fdate(String(r.at).slice(0,10)):'')+'</small><br><small>'+(REQST[r.status]||r.status)+'</small></span></div>').join('');
  return h}}

 /* الأدمن: الطلبات المعلقة من كل المناديب */
 function t10pend(){
  const out=[];
  for(const r of t10reps()){const S=t10state(r.uid);if(!S)continue;
   for(const q of (S.delreqs||[]))if(q.status==='pending')out.push({rep:r,q})}
  out.sort((a,b)=>String(a.q.at).localeCompare(String(b.q.at)));
  return out}
 window.t10pendCount=()=>{try{return t10pend().length}catch(e){return 0}};
 window.t10resolve=async(uid,rid,ok)=>{
  if(!adminMode())return;
  if(T10.busy)return;
  const r=t10reps().find(x=>x.uid===uid)||{};
  if(ok&&!confirm('الموافقة هتمسح العميل ده من قائمة "'+(r.name||'المندوب')+'" نهائي. متابعة؟'))return;
  T10.busy=true;
  try{
   const S=await cloudRepFetch(uid);
   if(!S){alert('مش قادر أقرا بيانات المندوب من السحابة.');T10.busy=false;return}
   S.delreqs=S.delreqs||[];
   const q=S.delreqs.find(x=>x.id==rid);
   if(!q||q.status!=='pending'){alert('الطلب ده اتعامل فيه قبل كده.');T10.busy=false;T10.asked=false;render();return}
   if(ok)S.accounts=(S.accounts||[]).filter(a=>a.id!=q.account_id&&String(a.name).trim()!==String(q.name).trim());
   q.status=ok?'approved':'rejected';q.resolved_at=new Date().toISOString();
   await cloudRepSave(uid,S);
   alert(ok?'تم ✅ اتمسح العميل من قائمة '+(r.name||'المندوب'):'تم رفض الطلب. العميل هيفضل في قائمة '+(r.name||'المندوب'));
  }catch(x){alert('حصلت مشكلة: '+((x&&x.message)||x))}
  T10.busy=false;T10.asked=false;
  if(typeof r7load==='function')try{r7load()}catch(e){}
  render()};
 function reqsHtml(){
  const P=t10pend();
  if(!P.length)return '';
  return '<h3>طلبات حذف العملاء ('+P.length+')</h3>'+P.map(({rep,q})=>'<div class="invrow vcard"><span class=no>🗑</span><span class=m><b>'+e10(q.name)+'</b> <span class=tag>'+e10(rep.name||'')+'</span><br><small>السبب: '+e10(q.reason||'-')+'</small><br><small>'+(q.at?fdate(String(q.at).slice(0,10)):'')+'</small></span><span class=vbtns><button class="add sm" onclick="t10resolve(\''+rep.uid+'\','+q.id+',true)">موافقة (مسح)</button><button class="add sm grey" onclick="t10resolve(\''+rep.uid+'\','+q.id+',false)">رفض</button></span></div>').join('')}

 /* ========== 2) عملاء المناديب عند الأدمن ========== */
 const T10={asked:false,busy:false};
 const t10feed=()=>{if(T10.asked||typeof r7load!=='function')return;T10.asked=true;
  if(typeof t7reps==='function'&&t7reps().length)return;
  try{r7load()}catch(e){}};
 const t10reps=()=>{try{return typeof t7reps==='function'?t7reps():[]}catch(e){return[]}};
 const t10state=u=>{try{return typeof t7state==='function'?t7state(u):null}catch(e){return null}};
 const e10=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

 /* نسخ عميل من قائمة مندوب لقائمة الأدمن */
 window.t10take=(uid,aid)=>{
  if(!adminMode())return;
  const S=t10state(uid);if(!S)return;
  const a=(S.accounts||[]).find(x=>x.id==aid);if(!a)return;
  const s=store();
  if(s.accounts.find(x=>String(x.name).trim()===String(a.name).trim())){alert('العميل ده موجود عندك بنفس الاسم قبل كده.');return}
  s.accounts.push({id:nid(s,'accounts'),name:a.name,type:a.type,city:a.city||'',contact:a.contact||'',phone:a.phone||'',rep_id:0,lat:a.lat||0,lng:a.lng||0,discount:a.discount||0});
  save(s);render()};

 /* إرسال عملاء من قائمة الأدمن لمندوب (نسخ داخل نسخة المندوب على السحابة) */
 window.t10assign=async e=>{
  e.preventDefault();
  if(!adminMode())return;
  if(T10.busy)return;
  const f=new FormData(e.target),uid=String(f.get('rep')||''),city=String(f.get('city')||'').trim();
  if(!uid){alert('اختار المندوب الأول');return}
  const s=store(),have={};
  let list=[];
  f.getAll('acc').forEach(id=>{const a=s.accounts.find(x=>x.id==id);if(a&&!have[a.id]){have[a.id]=1;list.push(a)}});
  if(city)s.accounts.filter(a=>String(a.city||'').trim().toLowerCase()===city.toLowerCase()).forEach(a=>{if(!have[a.id]){have[a.id]=1;list.push(a)}});
  if(!list.length){alert('اختار عميل واحد على الأقل، أو اكتب اسم منطقة زي ما هي متسجلة عندك');return}
  const r=t10reps().find(x=>x.uid===uid)||{};
  if(!confirm('هيتم نسخ '+list.length+' عميل لقائمة "'+(r.name||'المندوب')+'". العملاء اللي بأسماء موجودة عنده قبل كده هيتخطاهم النظام. متابعة؟'))return;
  T10.busy=true;
  try{
   const S=await cloudRepFetch(uid);
   if(!S){alert('المندوب ده لسه ما فتحش التطبيق أول مرة، فمفيش نسخة بيانات على السحابة تتضاف ليها. خليه يفتح التطبيق مرة وهو متصل وبعدين ابعت.');T10.busy=false;return}
   S.accounts=S.accounts||[];S._id=S._id||{};
   let added=0,skipped=0;
   for(const a of list){
    if(S.accounts.find(x=>String(x.name).trim()===String(a.name).trim())){skipped++;continue}
    const id=(S._id.accounts=(S._id.accounts||0)+1);
    S.accounts.push({id,name:a.name,type:a.type,city:a.city||'',contact:a.contact||'',phone:a.phone||'',rep_id:0,lat:a.lat||0,lng:a.lng||0,discount:a.discount||0});
    added++}
   if(added)await cloudRepSave(uid,S);
   alert('تم ✅ اتضاف '+added+' عميل لقائمة '+(r.name||'المندوب')+(skipped?' ('+skipped+' اتخطوا لأنهم موجودين بأسمائهم عنده)':'')+'. هتظهر عنده أول ما يفتح التطبيق وهو متصل.');
  }catch(x){alert('حصلت مشكلة أثناء الإرسال: '+((x&&x.message)||x))}
  T10.busy=false;
  render()};

 function assignHtml(){
  const reps=t10reps(),s=store();
  if(!reps.length)return '<p class=hint>اعمل حساب مندوب الأول من الإعدادات ← حسابات المناديب، وبعدها تقدر تبعتله عملاء.</p>';
  const ropts=reps.map(r=>'<option value="'+r.uid+'">'+e10(r.name||'')+' ('+e10(r.email||'')+')</option>').join('');
  const accs=s.accounts.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
  const boxes=accs.map(a=>'<label class=chk style="display:block;padding:3px 0"><input type=checkbox name=acc value="'+a.id+'"> '+e10(a.name)+(a.city?' <small class=hint>'+e10(a.city)+'</small>':'')+'</label>').join('')||'<p class=hint>مفيش عملاء في قائمتك لسه.</p>';
  return '<form onsubmit="t10assign(event)"><label class=fl>المندوب<select name=rep><option value="">اختار المندوب...</option>'+ropts+'</select></label>'+
   '<label class=fl>منطقة كاملة (اختياري)<input name=city placeholder="اسم المنطقة زي ما هو مسجل، مثال: شبين الكوم"></label>'+
   '<div style="max-height:220px;overflow:auto;border:1px solid #d5dbe8;border-radius:8px;padding:6px;margin:6px 0">'+boxes+'</div>'+
   '<button class=add>📤 إرسال نسخة للمندوب</button></form>'+
   '<p class=hint>الإرسال بينسخ العملاء لقائمة المندوب على السحابة. لو المندوب شغال على التطبيق دلوقتي، الأفضل يقفله ويفتحه تاني بعد الإرسال عشان يشوف القائمة الجديدة.</p>'}

 function teamCustHtml(){
  const reps=t10reps();
  if(!reps.length)return '<p class=hint>جاري تحميل بيانات المناديب... لو مفيش حسابات مناديب، اعمل حساب من الإعدادات ← حسابات المناديب.</p>';
  let out='',tot=0;
  for(const r of reps){
   const S=t10state(r.uid),accs=S?(S.accounts||[]).slice().sort((a,b)=>b.id-a.id):[];
   tot+=accs.length;
   out+='<h4>👤 '+e10(r.name||'مندوب')+' ('+accs.length+')</h4>';
   if(!S){out+='<p class=hint>مفيش بيانات محفوظة على السحابة لسه.</p>';continue}
   out+=accs.map(a=>'<div class="invrow vcard"><span class=no>🏥</span><span class=m><b>'+e10(a.name)+'</b> <span class=tag>'+e10(r.name||'')+'</span><br><small>'+e10(TY[a.type]||a.type||'')+(a.city?' - '+e10(a.city):'')+(a.phone?' - <span dir=ltr>'+e10(a.phone)+'</span>':'')+'</small></span><span class=vbtns><button class="add sm" onclick="t10take(\''+r.uid+'\','+a.id+')">انسخه لقائمتي</button></span></div>').join('')||'<p class=hint>مفيش عملاء عنده لسه.</p>'}
  return {html:out,tot}}

 /* تاب العملاء عند الأدمن: قائمته + قسم المناديب + إرسال عملاء */
 if(V.accounts){const _va=V.accounts;V.accounts=function(){
  let h=_va();
  if(!adminMode())return h;
  t10feed();
  const s=store(),t=teamCustHtml();
  const tot=typeof t==='object'?t.tot:0,body=typeof t==='object'?t.html:t;
  return reqsHtml()+h+'<h3>📤 إرسال عملاء لمندوب</h3><details class=sec><summary>اختار العملاء أو المنطقة والمندوب</summary>'+assignHtml()+'</details>'+
   '<h3>عملاء المناديب ('+tot+') <small class=hint>عملاءك انت: '+s.accounts.length+'</small></h3>'+
   '<p class=hint>دي قوائم المناديب بتتحدث من السحابة. المندوب بيضيف عملاءه بنفسه من عنده، وهما بيظهروا هنا. القوائم دي للقراءة: تقدر تنسخ أي عميل لقائمتك.</p>'+body}}

 /* تاب الفريق: طلبات الحذف في الأول */
 if(V.team){const _vt=V.team;V.team=function(){
  const h=_vt();
  if(!adminMode())return h;
  return reqsHtml()+h}}

 /* عداد أحمر على القائمة لما يكون في طلبات حذف معلقة */
 const st10=document.createElement('style');
 st10.textContent='.reqb{display:inline-block;background:#c62828;color:#fff;border-radius:10px;font-size:11px;font-weight:700;padding:0 6px;margin-inline-start:3px}';
 document.head.appendChild(st10);
 const _nav10=window.nav;
 window.nav=function(){
  _nav10.apply(this,arguments);
  try{
   if(!adminMode())return;
   const c=t10pendCount();if(!c)return;
   document.querySelectorAll('#nav button').forEach(b=>{
    const oc=b.getAttribute('onclick')||'';
    if((oc.indexOf("'team'")>=0||b.textContent.indexOf('الإدارة')>=0)&&b.querySelector('.reqb')==null)b.insertAdjacentHTML('beforeend','<span class=reqb>'+c+'</span>')});
  }catch(e){}};

 /* الجداول العريضة (العملاء، التحصيل، المرتجعات، المبيعات، المنتجات، التقارير) كانت بتتقص
    على شاشة الموبايل. بعد كل رسم، كل جدول بيتلف في صندوق بيتمرر يمين وشمال.
    جدول الفاتورة للطباعة (inv-tbl) بيتساب زي ما هو. */
 const stS=document.createElement('style');
 stS.textContent='.tscroll{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%;border-radius:8px}.tscroll>table{margin:0}';
 document.head.appendChild(stS);
 const _r10=window.render;
 window.render=async function(){
  const r=await _r10.apply(this,arguments);
  try{const app=document.getElementById('app');if(app)app.querySelectorAll('table').forEach(t=>{
   if(t.closest('.tscroll')||t.className==='inv-tbl')return;
   const d=document.createElement('div');d.className='tscroll';
   t.parentNode.insertBefore(d,t);d.appendChild(t)})}catch(e){}
  return r};

 /* لوحة التحكم عند الأدمن: ملخص الفريق تحت الملخص الأساسي */
 if(V.dash){const _vd2=V.dash;V.dash=async function(){
  const h=await _vd2();
  if(!adminMode())return h;
  t10feed();
  const reps=t10reps();
  if(!reps.length)return h;
  const m0=new Date().toISOString().slice(0,7);
  let cust=0,iCnt=0,iTot=0,pTot=0;
  for(const r of reps){const S=t10state(r.uid);if(!S)continue;
   cust+=(S.accounts||[]).length;
   const inv=(S.invoices||[]).filter(v=>String(v.date).slice(0,7)===m0);
   iCnt+=inv.length;iTot+=inv.reduce((a,v)=>a+(Number(v.total)||0),0);
   pTot+=(S.payments||[]).filter(p=>String(p.date).slice(0,7)===m0).reduce((a,p)=>a+(Number(p.amount)||0),0)}
  return h+'<h3>ملخص الفريق (المناديب) - الشهر ده</h3><div class=cards><div class=card><span>عملاء المناديب</span><b>'+cust+'</b></div><div class=card><span>فواتير الشهر</span><b>'+iCnt+'</b></div><div class=card><span>مبيعات الشهر</span><b>'+n(iTot)+'</b></div><div class=card><span>تحصيل الشهر</span><b>'+n(pTot)+'</b></div></div><p class=hint>تفاصيل كل مندوب من تاب الفريق، وقوائم عملائهم من تاب العملاء.</p>'}}
})();
