/* SalesFlow round 6: صلاحيات المندوب.
   المندوب (أي حساب مش الأدمن) يشتغل عادي: فواتير وزيارات وتحصيل ومرتجعات وعملاء وعروض أسعار.
   الممنوع على المندوب: تغيير الأسعار (أساسية أو خاصة أو سعر صنف في فاتورة)، إضافة/تعديل/مسح منتجات،
   تغيير الإعدادات، مسح الفواتير، والمشتريات والتارجت وقائمة المناديب (حاجات الأدمن).
   المسموح للمندوب: الخصم (في الفاتورة وعرض السعر والخصم الافتراضي للعميل) يفضل قابل للتعديل. */
const isRep=()=>!!(window.cloudIsAdmin&&!cloudIsAdmin());
window.isRep=isRep;
window.denyRep=()=>{alert('دي من صلاحيات الأدمن بس. المندوب يقدر يغير الخصم في الفاتورة، لكن الأسعار والمنتجات والإعدادات ومسح الفواتير للأدمن.');return false};
const REPHIDE={purchases:1,targets:1,reps:1};
const REPTABBLOCK={products:1,targets:1,reps:1,ctypes:1};

/* ---------- nav: hide admin-only tabs ---------- */
const _nav6=window.nav;
window.nav=function(){
 if(!isRep())return _nav6();
 $('#nav').innerHTML=Object.entries(tabs).filter(x=>!REPHIDE[x[0]]).map(x=>{const k=x[0],v=x[1];return `<button class="${k==cur||(k==='invoices'&&cur.indexOf('inv-')===0)?'on':''}" onclick="go('${k}')">${v}</button>`}).join('')};
const _go6=window.go;
window.go=k=>{if(isRep()&&REPHIDE[k])k='dash';_go6(k)};
const _render6=window.render;
window.render=async function(){if(isRep()&&REPHIDE[cur]){cur='dash';try{location.hash='dash'}catch(e){}}await _render6()};

/* ---------- products: read-only list for reps ---------- */
const _prod6=V.products;
V.products=function(){
 if(!isRep())return _prod6();
 const net=p=>n(p.price*(1-(p.discount||0)/100));
 return '<h3>المنتجات</h3><p class=hint>المنتجات والأسعار بيحددها الأدمن. لو في سعر مش مظبوط كلم مديرك.</p>'+
 '<table><tr><th>المنتج</th><th>سعر الجمهور</th><th>الخصم %</th><th>بعد الخصم</th><th>المخزون</th><th>الصلاحية</th><th>التشغيلة</th></tr>'+
 D.products.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+n(p.price)+'</td><td>'+n(p.discount||0)+'</td><td>'+net(p)+'</td><td class="'+((p.stock||0)<=0?'over':'')+'">'+n(p.stock||0)+'</td><td>'+esc(p.expiry||'')+'</td><td>'+esc(p.batch||'')+'</td></tr>').join('')+'</table>'};

/* ---------- guards on admin-only actions ---------- */
const _saveProd6=window.saveProd;window.saveProd=id=>{if(isRep())return denyRep();_saveProd6(id)};
window.editProd=id=>{if(isRep())return denyRep();editP=id;render()};
const _add6=window.add;window.add=(e,t)=>{if(isRep()&&REPTABBLOCK[t]){if(e&&e.preventDefault)e.preventDefault();return denyRep()}return _add6(e,t)};
const _del6=window.del;window.del=async(t,id)=>{if(isRep()&&REPTABBLOCK[t])return denyRep();return _del6(t,id)};
const _delInv6=window.delInv;window.delInv=id=>{if(isRep())return denyRep();_delInv6(id)};
['pdAdd','pdSave','pdDel','pdLoad'].forEach(k=>{const f=window[k];if(f)window[k]=function(){if(isRep())return denyRep();return f.apply(null,arguments)}});
const _saveCfg6=window.saveCfg;window.saveCfg=e=>{if(isRep()){if(e&&e.preventDefault)e.preventDefault();return denyRep()}return _saveCfg6(e)};
const _saveCfg46=window.saveCfg4;window.saveCfg4=e=>{if(isRep()){if(e&&e.preventDefault)e.preventDefault();return denyRep()}return _saveCfg46(e)};
const _restoreF6=window.restoreFile;window.restoreFile=e=>{if(isRep())return denyRep();_restoreF6(e)};
const _restoreP6=window.restorePrev;window.restorePrev=()=>{if(isRep())return denyRep();_restoreP6()};
const _sap6=window.setAccPrice;window.setAccPrice=(a,p,v)=>{if(isRep())return denyRep();_sap6(a,p,v)};

/* ---------- invoice: fixed item price, no delete, discount stays editable ---------- */
const _invs6=V.invoices;
V.invoices=function(){
 const h=_invs6();
 if(!isRep())return h;
 return h
  .replace('<h3>فاتورة جديدة</h3>','<h3>فاتورة جديدة</h3><p class=hint>سعر الجمهور ثابت من الأدمن. اللي تقدر تغيره هو الخصم بس.</p>')
  .replace('<input id=iprice name=price type=number','<input id=iprice name=price type=number readonly')
  .replace(/<button class=x onclick="delInv\(\d+\)">×<\/button>/g,'')};
const _addItem6=window.addItem;
window.addItem=e=>{
 if(!isRep())return _addItem6(e);
 const before=draft?draft.items.length:0;
 _addItem6(e);
 if(draft&&draft.items.length>before){const it=draft.items[draft.items.length-1],p=D.products.find(x=>x.id==it.product_id)||{},S=store();
  const sp=typeof specPrice==='function'?specPrice(S,Number(draft.account_id)||0,it.product_id):null;
  const pr=sp!=null?sp:(p.price||0);
  if(it.price!==pr){it.price=pr;it.total=+(it.qty*pr).toFixed(2);render()}}
};

/* ---------- statement: hide special-price editor, customer discount stays editable ---------- */
const _stmt6=V.statement;
V.statement=function(){
 let h=_stmt6();
 if(!isRep())return h;
 return h.replace(/<table><tr><th>المنتج<\/th><th>السعر الأساسي<\/th>[\s\S]*?<\/table>/,'<p class=hint>الأسعار الخاصة بيحددها الأدمن. تقدر تغير خصم العميل الافتراضي من الفورم اللي فوق.</p>')};

/* ---------- settings: account/sync/backup only ---------- */
const _set6=V.settings;
V.settings=function(){
 if(!isRep())return _set6();
 const lb=localStorage.getItem('salesflow.lastbackup');
 return '<h3>الإعدادات</h3><p class=hint>بيانات الشركة والأسعار والأرقام بيتحكم فيها الأدمن بس.</p>'
 +(window.cloudPanel?cloudPanel():'')
 +'<h3>نسخة احتياطية</h3><div class=panel><p class=hint>خد نسخة احتياطية من بياناتك من وقت للتاني وخزنها. آخر نسخة: '+(lb?fdate(lb):'لسه')+'.</p><button class=add onclick="backupDl()">⬇ تنزيل نسخة احتياطية</button></div>'};
