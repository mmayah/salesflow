/* SalesFlow round 11: ترحيب باسم المستخدم + اسم الشركة ولوجو فوق التطبيق.
   - لما حد يفتح صفحته يبان اسمه ودوره: الأدمن "أهلاً محمد (الأدمن)" والمندوب باسمه
     المحفوظ في قائمة الفريق. الترحيب سطر فوق لوحة التحكم + شريحة في الهيدر تفضل باينة.
   - اسم الشركة (من الإعدادات، company_ar الموجود) ولوجو الشركة يظهروا في الهيدر لأي حد
     بيستخدم التطبيق. الأدمن بيرفع اللوجو من الإعدادات (بيتحجم لوحده)، وممكن يشيله.
   - الأدمن بيزامن اسمه/البراند لنسخ المناديب أول ما بيانات فريقه تجيله لو مختلفة. */
(function(){
 const WKEY='sf.who';
 const st=document.createElement('style');
 st.textContent='.who{color:#fff;font-size:12px;font-weight:700;align-self:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw;opacity:.95}'+
  '.wlcm{background:linear-gradient(135deg,#14213d,#1f3461);color:#fff;border-radius:10px;padding:10px 14px;margin:0 0 10px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap}'+
  '.wlcm small{font-weight:400;opacity:.85}'+
  'header h1{display:flex;align-items:center;gap:8px}'+
  'header h1 img{max-height:30px;max-width:110px;border-radius:6px;background:#fff;padding:1px}'+
  '.brandrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}'+
  '.brandrow img{max-height:64px;max-width:200px;border-radius:8px;border:1px solid #ddd;background:#fff;padding:2px}';
 document.head.appendChild(st);
 const escW=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const cfg11=()=>{try{return (store().cfg)||{}}catch(e){return {}}};
 /* ---------- الهوية والترحيب ---------- */
 function who(){try{return JSON.parse(localStorage.getItem(WKEY)||'null')}catch(e){return null}}
 function setWho(w){try{localStorage.setItem(WKEY,JSON.stringify(w))}catch(e){}}
 async function resolveWho(){
  const rep=!!(window.isRep&&isRep());
  let name='',role=rep?'مندوب':'الأدمن';
  if(window.cloudMyName){try{name=await cloudMyName()||''}catch(e){}}
  if(!name){const c=cfg11();name=rep?(c.repname||''):(c.ownername||'')}
  if(!name&&!rep)name='محمد';
  const w={name,role,rep};setWho(w);return w;
 }
 function chip(w){const h=document.querySelector('.hbtns');if(!h||!w)return;
  let e=document.getElementById('who');if(!e){e=document.createElement('span');e.id='who';e.className='who';h.prepend(e)}
  const t='👤 '+escW(w.name||'مندوب')+' · '+escW(w.role);if(e.innerHTML!==t)e.innerHTML=t}
 /* ---------- براند الشركة في الهيدر ---------- */
 function paintBrand(){const h1=document.querySelector('header h1');if(!h1)return;
  const c=cfg11(),logo=c.logo||'',nm=String(c.company_ar||'').trim();
  let h='';
  if(logo)h+='<img src="'+logo+'" alt="شعار الشركة">';
  h+='<span>'+(nm?escW(nm):(logo?'':'SalesFlow'))+'</span>';
  if(h1.innerHTML!==h)h1.innerHTML=h}
 /* ---------- رفع اللوجو من الإعدادات (أدمن بس) ---------- */
 window.t11Logo=ev=>{const f=ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;
  if(!/^image\//.test(f.type)){alert('اختار ملف صورة');return}
  const rd=new FileReader();
  rd.onload=()=>{const img=new Image();
   img.onload=()=>{const M=160,sc=Math.min(1,M/Math.max(img.width,img.height));
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*sc));cv.height=Math.max(1,Math.round(img.height*sc));
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    let url=cv.toDataURL('image/png');
    if(url.length>120000)url=cv.toDataURL('image/jpeg',0.85);
    if(url.length>150000){alert('الصورة كبيرة حتى بعد الضغط، جرب صورة أصغر');return}
    const s=store();s.cfg=s.cfg||{};s.cfg.logo=url;save(s);render()};
   img.onerror=()=>alert('الصورة دي مش شغالة، جرب صورة تانية');
   img.src=rd.result};
  rd.onerror=()=>alert('مش قادر أقرا الملف');
  rd.readAsDataURL(f)};
 window.t11LogoDel=()=>{const s=store();if(s.cfg)delete s.cfg.logo;save(s);render()};
 if(typeof V!=='undefined'&&V.settings){const _set11=V.settings;V.settings=function(){let h=_set11();
  if(window.isRep&&isRep())return h;
  const c=cfg11();
  h+='<h3>شعار الشركة</h3><div class=panel><p class=hint>اللوجو واسم الشركة (من فورم بيانات الفاتورة فوق) بيظهروا فوق التطبيق عندك وعند كل المناديب.</p><div class=brandrow>'+
   (c.logo?'<img src="'+c.logo+'" alt>':'<span class=hint>مفيش لوجو لسه</span>')+'</div>'+
   '<input type=file accept="image/*" onchange="t11Logo(event)"> '+
   (c.logo?'<button class="add grey" onclick="t11LogoDel()">شيل اللوجو</button>':'')+'</div>';
  return h}}
 /* سطر الترحيب فوق لوحة التحكم */
 if(typeof V!=='undefined'&&V.dash){const _dash11=V.dash;V.dash=async function(){const h=await _dash11();const w=who();
  if(!w)return h;
  return '<div class=wlcm>👋 أهلاً '+(w.name?escW(w.name):'بيك')+' <small>· '+escW(w.role)+' — الصفحة دي مفتوحة بحسابك</small></div>'+h}}
 /* التحديث بعد كل رسم */
 const _r11=window.render;window.render=async function(){const x=await _r11.apply(null,arguments);const w=who();if(w)chip(w);paintBrand();return x};
 const kick=()=>resolveWho().then(w=>{chip(w);paintBrand();try{if(cur==='dash')render()}catch(e){}}).catch(()=>{});
 kick();setTimeout(kick,2500);setTimeout(kick,8000);
 /* الأدمن: زامن اسم المندوب وبراند الشركة جوه نسخة كل مندوب لو مختلفة */
 if(window.cloudTeamFeed&&!(window.isRep&&isRep())){
  const _tf11=window.cloudTeamFeed;
  window.cloudTeamFeed=async function(){const f=await _tf11.apply(null,arguments);
   try{if(f&&f.reps&&window.cloudRepSave){const A=cfg11();
    for(const r of f.reps){const S=f.data&&f.data[r.uid];if(!S)continue;
     const c=S.cfg||{};
     const gn=!r.name||r.name==='مندوب';
     const keepRep=gn&&c.repname&&c.repname!=='مندوب';
     const diff=((r.name&&!keepRep)&&c.repname!==r.name)||String(c.company_ar||'')!==String(A.company_ar||'')||String(c.logo||'')!==String(A.logo||'');
     if(diff){S.cfg=Object.assign({},c,{repname:keepRep?c.repname:(r.name||c.repname||''),company_ar:A.company_ar||'',logo:A.logo||''});
      try{await cloudRepSave(r.uid,S)}catch(e){console.warn('brand sync',e)}}}}}catch(e){console.warn(e)}
   return f};
 }
 window.r11who=resolveWho;
})();
