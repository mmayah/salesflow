/* SalesFlow round 19: عرض المكتب ثلاثي الأبعاد (أيزومتريك بالـCSS، من غير أي مكتبة أو WebGL).
   كل مندوب بيظهر كشخصية واقفة على أرضية المكتب، فوق راسه اسمه وحالته (شغال/فاضي/خلص/مش متصل)،
   والضغط عليه بيفتح كارته تحت (شغله النهاردة + آخر حركة + زرار صفحته ومهمة).
   خفيف جدًا: مفيش رسومات ثقيلة ولا textures ولا مكتبات خارجية، وبيتوقف عن الحركة لما التاب يبقى مخفي.
   لو المتصفح مش بيدعم transform-3d (نادر) بيرجع لكروت عادية. */
(function(){
 const R19={sel:null};
 const esc19=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const repMode19=()=>!!(window.isRep&&isRep());
 const today19=()=>window.r14day?r14day():new Date().toISOString().slice(0,10);
 const num19=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:0});
 const ago19=ms=>window.r14ago?r14ago(ms):'';
 const st=document.createElement('style');
 st.textContent='.o3d{position:relative;height:350px;border-radius:14px;overflow:hidden;margin:10px 0;'+
  'background:radial-gradient(120% 90% at 50% 10%,#1d4a37 0%,#0f2b21 55%,#0a1f18 100%);border:1px solid #0d3a2a}'+
  '.o3d .floor{position:absolute;left:50%;top:56%;width:340px;height:340px;margin:-170px 0 0 -170px;'+
  'transform:perspective(600px) rotateX(58deg) rotateZ(-45deg);background:linear-gradient(135deg,#12563b,#0c3827);'+
  'border:2px solid #1f7a52;border-radius:10px;box-shadow:0 26px 40px #0007}'+
  '.o3d .floor:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#ffffff14 1px,transparent 1px),linear-gradient(90deg,#ffffff14 1px,transparent 1px);background-size:34px 34px;border-radius:8px}'+
  
  '.o3d .row{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;padding:0 6px 44px;gap:2px}'+
  '.o3d .desk{position:absolute;bottom:2px;left:50%;margin-left:-24px;width:48px;height:11px;border-radius:3px;background:linear-gradient(#f2e7cf,#cbb894);transform:skewX(-26deg);box-shadow:0 3px 0 #8d7c5f,0 8px 10px #0004;z-index:0}'+
  '.o3d .seat{width:31%;max-width:120px;min-width:92px;display:flex;flex-direction:column;align-items:center;cursor:pointer;position:relative;padding-bottom:4px}'+
  '.o3d .lab{background:#0b1f18cc;border:1px solid #2c8f62;color:#eaf7f0;border-radius:10px;padding:2px 7px;font-size:11px;line-height:1.5;text-align:center;margin-bottom:4px;max-width:100%}'+
  '.o3d .lab b{display:block;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:96px}'+
  '.o3d .lab i{font-style:normal;font-size:10px;opacity:.9}'+
  '.o3d .fig{position:relative;width:34px;height:52px;z-index:1;margin-bottom:6px;animation:bob19 3.2s ease-in-out infinite}'+
  '.o3d .fig .h{position:absolute;left:9px;top:0;width:16px;height:16px;border-radius:50%;background:#f0c9a0;border:2px solid #00000022}'+
  '.o3d .fig .b{position:absolute;left:5px;top:15px;width:24px;height:28px;border-radius:9px 9px 6px 6px;background:#3d6fb5}'+
  '.o3d .fig .sh{position:absolute;left:1px;bottom:-2px;width:32px;height:8px;border-radius:50%;background:#00000055}'+
  '.o3d .seat.on .fig .b{background:#0f9d58}.o3d .seat.idle .fig .b{background:#e8a33d}.o3d .seat.done .fig .b{background:#6c7a99}.o3d .seat.off .fig .b{background:#a8b0c2}'+
  '.o3d .seat.sel{outline:2px solid #fca311;outline-offset:2px;border-radius:12px;background:#ffffff10}'+
  '.o3d .seat.sel .lab{border-color:#fca311}'+
  '.o3d .tagm{display:inline-block;width:7px;height:7px;border-radius:50%;margin-inline-end:4px;vertical-align:middle}'+
  '.o3d .tagm.on{background:#35d07f}.o3d .tagm.idle{background:#e8a33d}.o3d .tagm.done{background:#9aa6bf}.o3d .tagm.off{background:#7d879c}'+
  '.o3d .empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cfe6da;font-size:13px;text-align:center;padding:16px}'+
  '@keyframes bob19{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'+
  'body.noanim .o3d .fig{animation:none}'+
  '@media(prefers-reduced-motion:reduce){.o3d .fig{animation:none}}';
 document.head.appendChild(st);
 try{if(typeof tabs!=='undefined')tabs.office3d='🏢 المكتب 3D'}catch(e){}
 try{if(typeof REPHIDE!=='undefined')REPHIDE.office3d=1}catch(e){}
 document.addEventListener('visibilitychange',()=>{try{document.body.classList.toggle('noanim',document.hidden)}catch(e){}});

 window.t19pick=uid=>{R19.sel=(R19.sel===uid?null:uid);render()};
 function repStat(uid){
  const S=(window.r14state&&r14state(uid))||{},T=today19();
  const inv=(S.invoices||[]).filter(v=>String(v.date)===T);
  const pay=(S.payments||[]).filter(v=>String(v.date)===T);
  const vis=(S.visits||[]).filter(v=>String(v.date)===T);
  return{inv:inv.length,pay:pay.length,vis:vis.length,
   sales:inv.reduce((a,v)=>a+(+v.total||0),0),coll:pay.reduce((a,v)=>a+(+v.amount||0),0)};
 }
 V.office3d=function(){
  if(repMode19())return '<p class=hint>الصفحة دي للأدمن.</p>';
  const reps=(window.r14reps&&r14reps())||[];
  if(!reps.length){if(window.r14pull)r14pull();return '<h3>مكتب المناديب — 3D</h3><p class=hint>جاري تحميل المناديب...</p>'}
  let h='<div class=noprint><button class=add onclick="go(\'office\')">📋 عرض الكروت</button> <button class="add grey" onclick="r14refresh()">🔄 تحديث</button></div>';
  h+='<h3>🏢 مكتب المناديب</h3>';
  h+='<div class=o3d><div class=floor></div><div class=row>';
  for(const r of reps){
   const s=(window.r14status&&r14status(r.uid))||{key:'off',label:'مش متصل',cls:'off'};
   const ini=String(r.name||'م').trim().charAt(0);
   h+='<div class="seat '+s.cls+(R19.sel===r.uid?' sel':'')+'" onclick="t19pick(\''+r.uid+'\')">'+
     '<div class=lab><b>'+esc19(r.name||'مندوب')+'</b><i><span class="tagm '+s.cls+'"></span>'+s.label+'</i></div>'+
     '<div class=desk></div><div class=fig><div class=sh></div><div class=b></div><div class=h></div></div></div>';
  }
  h+='</div></div>';
  h+='<p class=r14muted>اضغط على أي مندوب تشوف شغله. الحالة بتتحدّث وهو فاتح البرنامج بس — مفيش تتبع في الخلفية.</p>';
  if(R19.sel){
   const r=reps.find(x=>x.uid===R19.sel);
   if(r){
    const s=(window.r14status&&r14status(r.uid))||{key:'off',label:'مش متصل',cls:'off',ago:''};
    const t=repStat(r.uid);
    h+='<div class=ofc><h3>'+esc19(r.name||'مندوب')+' <span class="pill '+s.cls+'">'+s.label+'</span></h3>'+
      '<div class=r14row><span class=r14g><b>النهاردة</b><small>'+t.vis+' زيارة · '+t.inv+' فاتورة · '+num19(t.coll)+' جنيه تحصيل</small>'+
      '<small>'+(s.ago?('آخر نبض '+s.ago):'مفيش نبض مسجل')+'</small></span></div>'+
      '<p><button class=add onclick="t7open(\''+r.uid+'\',this.dataset.n)" data-n="'+esc19(r.name||'').replace(/"/g,'')+'">صفحة المندوب</button> '+
      '<button class="add grey" onclick="t13transfer(\''+r.uid+'\',this.dataset.n)" data-n="'+esc19(r.name||'').replace(/"/g,'')+'">نقل الشغل</button> '+
      '<button class="add grey" onclick="go(\'custody\')">العهدة</button></p></div>';
   }
  }
  return h;
 };
 /* زرار الدخول للعرض من صفحة المكتب */
 if(typeof V!=='undefined'&&V.office){const _o19=V.office;V.office=function(){let h=_o19();
  if(repMode19())return h;
  return h.replace('<h3>مكتب المناديب</h3>','<h3>مكتب المناديب</h3><p><button class=add onclick="go(\'office3d\')">🏢 عرض المكتب 3D</button></p>')}};
})();
