/* SalesFlow round 5: multi-rep accounts. Admin creates/disables rep logins from Settings and views any rep's data read-only. Logic lives in cloud.js (cloudTeamList/cloudCreateRep/cloudSetDisabled/cloudRepFetch). */
const T5={list:null,loading:false,err:'',created:null,view:null,viewName:'',viewLoading:false};
async function t5load(){if(!window.cloudTeamList)return;T5.loading=true;T5.err='';render();
 try{T5.list=await cloudTeamList()}catch(e){T5.list=[];T5.err='مش قادر أقرا قائمة المناديب من السحابة. لو لسه ما حدثتش صلاحيات Firestore في لوحة Firebase، حدثها الأول وبعدين اضغط تحديث.'}
 T5.loading=false;render()}
window.t5create=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
 const nm5=String(f.name||'').trim(),em=String(f.email||'').trim(),pw=String(f.pass||'');
 if(!nm5||!em||!pw)return;
 const btn=e.target.querySelector('button');if(btn)btn.disabled=true;
 try{await cloudCreateRep(nm5,em,pw);T5.created={name:nm5,email:em,pass:pw};e.target.reset();T5.list=null;await t5load()}
 catch(x){alert(x&&x.message?x.message:x)}
 if(btn)btn.disabled=false};
window.t5toggle=async(uid2,dis)=>{try{await cloudSetDisabled(uid2,dis);T5.list=null;await t5load()}catch(x){alert(x&&x.message?x.message:x)}};
window.t5view=async(uid2,name2)=>{T5.view=null;T5.viewName=name2||'';T5.viewLoading=true;T5.err='';render();
 try{T5.view=await cloudRepFetch(uid2);if(!T5.view)T5.err='المندوب ده لسه ما فتحش التطبيق، مفيش بيانات.'}
 catch(e){T5.err='مش قادر أقرا بيانات المندوب. اتأكد إن صلاحيات Firestore اتحدثت.'}
 T5.viewLoading=false;render()};
window.t5close=()=>{T5.view=null;T5.viewName='';render()};
function t5repView(){const S=T5.view;if(!S)return T5.viewLoading?'<p class=hint>جاري قراءة البيانات...</p>':'';
 const T0=nowDay(),m0=T0.slice(0,7),accs=S.accounts||[],invs0=S.invoices||[];
 const invs=invs0.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.id-a.id));
 const mInv=invs.filter(v=>String(v.date).indexOf(m0)===0),mTot=r2(mInv.reduce((a,v)=>a+(+v.total||0),0));
 const vt=(S.visits||[]).filter(v=>v.date===T0);
 const pays=r2((S.payments||[]).filter(p=>String(p.date).indexOf(m0)===0).reduce((a,p)=>a+(+p.amount||0),0));
 const accName=id=>{const a=accs.find(x=>x.id==id);return a?a.name:'-'};
 let h='<h4>بيانات: '+esc(T5.viewName)+' <button class="add sm grey" onclick="t5close()">قفل</button></h4>';
 h+='<div class=cards><div class=card><span>العملاء</span><b>'+accs.length+'</b></div><div class=card><span>فواتير الشهر</span><b>'+mInv.length+'</b></div><div class=card><span>مبيعات الشهر</span><b>'+n(mTot)+'</b></div><div class=card><span>تحصيل الشهر</span><b>'+n(pays)+'</b></div><div class=card><span>زيارات النهاردة</span><b>'+vt.length+'</b></div></div>';
 h+='<h4>آخر الفواتير</h4>'+(invs.slice(0,10).map(v=>'<div class=invrow><span class=no>'+esc(v.number)+'</span><span class=m>'+esc(accName(v.account_id))+'<br><small>'+esc(v.date)+'</small></span><b>'+n(v.total)+'</b></div>').join('')||'<p class=hint>مفيش فواتير</p>');
 h+='<h4>العملاء ('+accs.length+')</h4>'+(accs.slice().sort((a,b)=>b.id-a.id).slice(0,50).map(a=>'<div class=invrow><span class=m><b>'+esc(a.name)+'</b> <small>'+esc(a.city||'')+'</small>'+(a.phone?'<br><small dir=ltr>'+esc(a.phone)+'</small>':'')+'</span></div>').join('')||'<p class=hint>مفيش عملاء</p>');
 return h}
function t5html(){let h='<p class=hint>كل مندوب يدخل بإيميل وباسورد خاص بيه من أي موبايل، ويشوف عملاءه وفواتيره بس. انت الأدمن: تشوف بيانات الكل، وتعمل حسابات جديدة وتوقف اللي تحب. المندوب الجديد بيبدأ بنفس المنتجات والإعدادات الحالية ومن غير عملاء.</p>';
 h+='<form onsubmit="t5create(event)"><input name=name placeholder="اسم المندوب" required><input name=email type=email placeholder="إيميل المندوب" dir=ltr required><input name=pass type=text placeholder="باسورد مؤقت (6 حروف أو أكتر)" dir=ltr required minlength=6 autocomplete=off><button class=add>إنشاء حساب مندوب</button></form>';
 if(T5.created)h+='<div class=panel><b>✅ اتعمل حساب '+esc(T5.created.name)+'</b><p>الإيميل: <b dir=ltr>'+esc(T5.created.email)+'</b><br>الباسورد المؤقت: <b dir=ltr>'+esc(T5.created.pass)+'</b></p><p class=hint>ابعتهم للمندوب بنفسك. لو الإيميل حقيقي، المندوب يقدر يغير الباسورد من "نسيت كلمة السر" في صفحة الدخول. البيانات دي هتختفي أول ما تتعمل حساب جديد أو ترجع للصفحة.</p></div>';
 if(T5.err)h+='<p class=over>'+esc(T5.err)+'</p>';
 h+='<p><button class="add sm" onclick="T5.list=null;t5load()">🔄 تحديث القائمة</button></p>';
 if(T5.loading&&T5.list===null)h+='<p class=hint>جاري تحميل القائمة...</p>';
 else if(T5.list)h+=(T5.list.map(r=>'<div class="invrow vcard"><span class=no>👤</span><span class=m><b>'+esc(r.name)+'</b> '+(r.disabled?'<span class="tag off">موقوف</span>':'<span class=tag>شغال</span>')+'<br><small dir=ltr>'+esc(r.email)+'</small>'+(r.lastSync?'<br><small>آخر حفظ: '+esc(new Date(r.lastSync).toLocaleString('ar-EG'))+'</small>':'<br><small class=hint>لسه ما فتحش التطبيق</small>')+'</span><span class=vbtns><button class="add sm" data-n="'+esc(r.name)+'" onclick="t5view(\''+r.uid+'\',this.dataset.n)">عرض البيانات</button><button class="add sm grey" onclick="t5toggle(\''+r.uid+'\','+(r.disabled?'false':'true')+')">'+(r.disabled?'تشغيل الحساب':'إيقاف الحساب')+'</button></span></div>').join('')||(T5.err?'':'<p class=hint>لسه مفيش مناديب. اعمل أول حساب من الفورم فوق.</p>'));
 h+=t5repView();
 return h}
const _set5=V.settings;
V.settings=function(){let h=_set5();
 if(window.cloudIsAdmin&&cloudIsAdmin()){if(T5.list===null&&!T5.loading)t5load();
  h+='<details class=sec><summary>حسابات المناديب</summary>'+t5html()+'</details>'}
 return h};
