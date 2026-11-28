/* SalesFlow round 9: مراجعة الموبايل. القوائم قبل نماذج الإضافة، عناوين للحقول، فاتورة جديدة قابلة للطي. */
(function(){
 const st=document.createElement('style');
 st.textContent='.fcap{display:block;flex:0 0 100%;width:100%;flex:0 0 100%;width:100%;font-size:12px;color:#555;margin:6px 2px 2px}details.addbox{background:#fff;border:1px solid #d5dbe8;border-radius:10px;margin:10px 0;padding:0}details.addbox>summary{cursor:pointer;font-weight:700;padding:12px;color:#14213d;list-style:none;font-size:15px}details.addbox>summary::-webkit-details-marker{display:none}details.addbox[open]>summary{border-bottom:1px solid #e3e8f2}details.addbox>.abody{padding:8px 10px}'+
 '@media(max-width:700px){.invrow{flex-wrap:wrap;gap:6px}.invrow .m{flex:1 1 130px;min-width:0}.invrow .no{min-width:44px}}@media print{details.addbox{display:none}}';
 document.head.appendChild(st);
 const CAP={account_id:'العميل',rep_id:'المندوب',product_id:'المنتج',month:'الشهر',units:'وحدات التارجت',type:'النوع',qty:'الكمية',date:'التاريخ',dir:'نوع الحركة',stage:'المرحلة',purpose:'نوع الزيارة',supplier:'المورد',amount:'المبلغ',note:'ملاحظة',phone:'التليفون',city:'المنطقة',name:'الاسم',contact:'الشخص المسؤول',price:'السعر',discount:'الخصم %',batch:'التشغيلة',expiry:'الصلاحية',kind:'النوع'};
 const TITLE={accounts:'➕ إضافة عميل جديد',visits:'➕ تسجيل زيارة جديدة',returns:'➕ تسجيل مرتجع',pipeline:'➕ إضافة صفقة',followups:'➕ إضافة متابعة',targets:'➕ إضافة تارجت',stock:'➕ حركة مخزون يدوية',sales:'➕ تسجيل عملية بيع',reps:'➕ إضافة مندوب',products:'➕ إضافة منتج'};
 function caps(app){
  app.querySelectorAll('input,select,textarea').forEach(el=>{
   if(el.closest('label')||el.closest('.cm-editor')||el.dataset.cap)return;
   const t=(el.type||'').toLowerCase();if(['hidden','checkbox','radio','submit','button','file','search'].indexOf(t)>=0)return;
   if(!el.closest('form'))return;
   let c=el.getAttribute('placeholder')||'';
   if(!c||el.tagName==='SELECT')c=CAP[el.name]||c;
   if(!c&&el.tagName==='SELECT')return;
   if(!c)return;
   el.dataset.cap=1;
   const s=document.createElement('span');s.className='fcap';s.textContent=c.replace(/\s*\(.*\)\s*$/,'');
   el.parentNode.insertBefore(s,el)})}
 function wrap(first,last,title,open){
  const d=document.createElement('details');d.className='addbox noprint';if(open)d.open=true;
  const s=document.createElement('summary');s.textContent=title;d.appendChild(s);
  const b=document.createElement('div');b.className='abody';d.appendChild(b);
  first.parentNode.insertBefore(d,first);
  let n=first;while(n){const nx=n.nextSibling;b.appendChild(n);if(n===last)break;n=nx}
  return d}
 window._invOpen=false;
 function collapseForm(app){
  const title=TITLE[cur];if(!title||app.querySelector('details.addbox'))return;
  const F=app.querySelector('form');if(!F)return;
  let top=F;while(top.parentNode&&top.parentNode!==app)top=top.parentNode;
  if(top.parentNode!==app)return;
  /* لو الفورم بعد أول جدول/قائمة مايتغيرش */
  const T=app.querySelector('table,.invrow,.vcard');
  if(T&&(F.compareDocumentPosition(T)&Node.DOCUMENT_POSITION_PRECEDING))return;
  let first=top;
  while(first.previousElementSibling&&/^(H3|P)$/.test(first.previousElementSibling.tagName)&&first.previousElementSibling.tagName!==undefined)first=first.previousElementSibling;
  const h=first.tagName==='H3'?first:null;
  wrap(first,top,title+(h&&false?'':''),false)}
 function invoicesLayout(app){
  if(cur!=='invoices'||app.querySelector('details.addbox'))return;
  const hs=[...app.querySelectorAll('h3')];
  const hNew=hs.find(h=>h.textContent.trim()==='فاتورة جديدة'),hList=hs.find(h=>h.textContent.trim()==='الفواتير');
  if(!hNew||!hList||hNew.parentNode!==app||hList.parentNode!==app)return;
  const kids=[...app.childNodes],iN=kids.indexOf(hNew),iL=kids.indexOf(hList);
  if(iL<iN)return;
  const formNodes=kids.slice(iN,iL),listNodes=kids.slice(iL);
  const hasItems=!!(typeof draft!=='undefined'&&draft&&draft.items&&draft.items.length);
  const d=document.createElement('details');d.className='addbox';d.id='newinv';
  d.open=hasItems||window._invOpen;
  d.addEventListener('toggle',()=>{window._invOpen=d.open});
  d.insertAdjacentHTML('afterbegin','<summary>➕ فاتورة جديدة</summary>');
  const b=document.createElement('div');b.className='abody';d.appendChild(b);
  formNodes.slice(1).forEach(n=>b.appendChild(n));hNew.remove();
  const ref=listNodes[0];
  if(d.open){app.insertBefore(d,ref)}
  else{const fg=app.querySelector('.flowguide');const anchor=fg?fg.nextSibling:app.firstChild;
   /* القائمة (بعد الفلتر) قبل الفاتورة الجديدة: الفاتورة الجديدة بالزر فوق */
   app.insertBefore(d,anchor)}
  /* لو مقفولة: حط الزر فوق وقائمة الفواتير تحته على طول */
 }
 const _r=window.render;
 window.render=async function(){
  const r=await _r.apply(this,arguments);
  try{
   const app=document.getElementById('app');if(!app)return r;
   if(cur!=='invoices'&&cur.indexOf('inv-')!==0)window._invOpen=false;
   invoicesLayout(app);collapseForm(app);caps(app);
  }catch(e){console.warn('r9',e)}
  return r};
 /* المندوب: القسم الإداري اسمه التقارير */
 const _n=window.nav;
 window.nav=function(){_n.apply(this,arguments);try{if(window.isRep&&isRep()){document.querySelectorAll('#nav .ng button').forEach(b=>{if(b.textContent.trim()==='الإدارة')b.textContent='التقارير'})}}catch(e){}};
})();
