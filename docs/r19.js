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
 st.textContent='.o3d{position:relative;height:300px;border-radius:14px;overflow:hidden;margin:10px 0;'+
  'background:radial-gradient(120% 90% at 50% 10%,#1d4a37 0%,#0f2b21 55%,#0a1f18 100%);border:1px solid #0d3a2a}'+
  '.o3d .floor{position:absolute;left:50%;top:50%;width:420px;height:420px;margin:-210px 0 0 -210px;'+
  'transform:perspective(600px) rotateX(58deg) rotateZ(-45deg);background:linear-gradient(135deg,#12563b,#0c3827);'+
  'border:2px solid #1f7a52;border-radius:10px;box-shadow:0 26px 40px #0007}'+
  '.o3d .floor:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#ffffff14 1px,transparent 1px),linear-gradient(90deg,#ffffff14 1px,transparent 1px);background-size:34px 34px;border-radius:8px}'+
  
  '.o3d .row{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;padding:0 4px 62px 92px;gap:0}'+
  '.o3d .desk{position:absolute;bottom:2px;left:50%;margin-left:-24px;width:48px;height:11px;border-radius:3px;background:linear-gradient(#f2e7cf,#cbb894);transform:skewX(-26deg);box-shadow:0 3px 0 #8d7c5f,0 8px 10px #0004;z-index:0}'+
  '.o3d .seat{width:32%;max-width:130px;min-width:96px;display:flex;flex-direction:column;align-items:center;cursor:pointer;position:relative;padding-bottom:4px}'+
  '.o3d .lab{background:#0b1f18cc;border:1px solid #2c8f62;color:#eaf7f0;border-radius:10px;padding:3px 8px;font-size:11.5px;line-height:1.5;text-align:center;margin-bottom:4px;max-width:100%}'+
  '.o3d .lab b{display:block;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:96px}'+
  '.o3d .lab i{font-style:normal;font-size:10px;opacity:.9}'+
  '.o3d .fig{position:relative;width:44px;height:66px;z-index:1;margin-bottom:8px;animation:bob19 3.2s ease-in-out infinite}'+
  '.o3d .fig .h{position:absolute;left:13px;top:0;width:19px;height:19px;border-radius:50%;background:#f0c9a0;border:2px solid #00000022}'+
  '.o3d .fig .b{position:absolute;left:7px;top:18px;width:31px;height:38px;border-radius:9px 9px 6px 6px;background:#3d6fb5}'+
  '.o3d .fig .sh{position:absolute;left:2px;bottom:-2px;width:40px;height:9px;border-radius:50%;background:#00000055}'+
  '.o3d .seat.on .fig .b{background:#0f9d58}.o3d .seat.idle .fig .b{background:#e8a33d}.o3d .seat.done .fig .b{background:#6c7a99}.o3d .seat.off .fig .b{background:#a8b0c2}'+
  '.o3d .seat.sel{outline:2px solid #fca311;outline-offset:2px;border-radius:12px;background:#ffffff10}'+
  '.o3d .seat.sel .lab{border-color:#fca311}'+
  '.o3d .tagm{display:inline-block;width:7px;height:7px;border-radius:50%;margin-inline-end:4px;vertical-align:middle}'+
  '.o3d .tagm.on{background:#35d07f}.o3d .tagm.idle{background:#e8a33d}.o3d .tagm.done{background:#9aa6bf}.o3d .tagm.off{background:#7d879c}'+
  '.o3d .empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cfe6da;font-size:13px;text-align:center;padding:16px}'+
  '.o3d .door{position:absolute;left:18px;bottom:30px;width:70px;text-align:center;z-index:2}'+
  '.o3d .door .dz{width:64px;height:78px;margin:0 auto;border:2px solid #2c8f62;border-bottom:0;border-radius:8px 8px 0 0;background:linear-gradient(180deg,#0e3b2a,#15543c)}'+
  '.o3d .door .dl{display:inline-block;font-size:9.5px;color:#d6efe2;margin-top:3px;white-space:nowrap;background:#0b1f18cc;border:1px solid #2c8f62;border-radius:8px;padding:1px 5px;max-width:100%;overflow:hidden;text-overflow:ellipsis}'+
  '.o3d .out{position:absolute;left:14px;bottom:118px;width:66px;display:flex;flex-wrap:wrap;gap:2px;justify-content:center;z-index:3}'+
  '.o3d .out .seat{width:56px;min-width:56px;padding-bottom:0}'+
  '.o3d .out .lab{font-size:10px;padding:1px 5px;margin-bottom:2px}.o3d .out .lab b{font-size:10px;max-width:54px}'+
  '.o3d .out .lab i{display:none}.o3d .out .fig{width:26px;height:40px}.o3d .out .fig .h{left:6px;width:13px;height:13px}'+
  '.o3d .out .fig .b{left:5px;top:14px;width:24px;height:30px}'+
  '.o3dm{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:8px;margin:10px 0}'+
  '.o3dm h3{margin:0 0 6px;font-size:14px}'+
  '.o3dm .mp{position:relative;height:180px;border-radius:10px;background:linear-gradient(135deg,#eef3ee,#e3ece6);border:1px solid #cfdcd3;overflow:hidden}'+
  '.o3dm .mp:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#0000000d 1px,transparent 1px),linear-gradient(90deg,#0000000d 1px,transparent 1px);background-size:26px 26px}'+
  '.o3dm .pin{position:absolute;transform:translate(-50%,-100%);background:#14213d;color:#fff;border:0;border-radius:14px 14px 14px 2px;padding:3px 8px;font-size:11px;font-family:inherit;cursor:pointer;white-space:nowrap;box-shadow:0 2px 6px #0003}'+
  '.o3dm .mp.live .pin{display:none}'+
  '.o3dm .mp.live:before{display:none}'+
  '.o3dm .pin.on{background:#0f9d58}.o3dm .pin.idle{background:#e8a33d}.o3dm .pin.done{background:#6c7a99}'+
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
 /* ---- خريطة حقيقية (Leaflet + OpenStreetMap) مع شبكة كخطة بديلة ---- */
 let LEAFLET=null,LMAP=null,LLOAD=false;
 function loadLeaflet(cb){
  if(LEAFLET)return cb(LEAFLET);
  if(window.L){LEAFLET=window.L;return cb(LEAFLET)}
  if(LLOAD){setTimeout(()=>loadLeaflet(cb),250);return}
  LLOAD=true;
  const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css);
  const sc=document.createElement('script');sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  sc.onload=()=>{LEAFLET=window.L;LLOAD=false;cb(LEAFLET)};
  sc.onerror=()=>{LLOAD=false;cb(null)};
  document.head.appendChild(sc);
 }
 function mountMap(pts){
  const box=document.getElementById('o3dmap');if(!box||!pts.length)return;
  loadLeaflet(L=>{
   if(!L)return;
   const el=document.getElementById('o3dmap');if(!el||typeof cur==='undefined'||cur!=='office3d')return;
   try{if(LMAP){LMAP.remove();LMAP=null}}catch(e){}
   const d=document.createElement('div');d.style.cssText='position:absolute;inset:0;z-index:1';el.appendChild(d);
   let m;try{m=L.map(d,{zoomControl:false,attributionControl:false,scrollWheelZoom:false,dragging:true}).setView([pts[0].lat,pts[0].lng],13)}catch(e){return}
   L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(m);
   let got=false;
   m.on('tileload',()=>{if(!got){got=true;el.classList.add('live')}});
   for(const p of pts){
    L.circleMarker([p.lat,p.lng],{radius:10,color:'#fff',weight:3,fillColor:p.color,fillOpacity:1})
     .addTo(m).bindTooltip(p.name,{permanent:true,direction:'top',offset:[0,-8],className:'pinlab'})
     .on('click',()=>{try{t19pick(p.uid)}catch(e){}});
   }
   if(pts.length>1)try{m.fitBounds(pts.map(p=>[p.lat,p.lng]),{padding:[34,34]})}catch(e){}
   LMAP=m;
   setTimeout(()=>{if(!got){try{m.remove()}catch(e){}LMAP=null;d.remove()}},6000);
  });
 }
 V.office3d=function(){
  if(repMode19())return '<p class=hint>الصفحة دي للأدمن.</p>';
  const reps=(window.r14reps&&r14reps())||[];
  if(!reps.length){if(window.r14pull)r14pull();return '<h3>مكتب المناديب — 3D</h3><p class=hint>جاري تحميل المناديب...</p>'}
  const loc=uid=>(window.r14loc&&r14loc(uid))||null;
  const isOut=r=>{const L=loc(r.uid);return !!(L&&Date.now()-L.at<2*3600e3)};
  const inDoor=reps.filter(isOut),atDesk=reps.filter(r=>!isOut(r));
  const rowsN=Math.max(1,Math.ceil(atDesk.length/3)),sceneH=300+(rowsN-1)*96;
  let h='<div class=noprint><button class=add onclick="go(\'office\')">📋 عرض الكروت</button> <button class="add grey" onclick="r14refresh()">🔄 تحديث</button></div>';
  h+='<h3>🏢 مكتب المناديب</h3>';
  h+='<div class=o3d style="height:'+sceneH+'px"><div class=floor></div>';
  if(inDoor.length){
   h+='<div class=out>';
   for(const r of inDoor){const s=(window.r14status&&r14status(r.uid))||{key:'off',label:'',cls:'off'};
    h+='<div class="seat '+s.cls+(R19.sel===r.uid?' sel':'')+'" onclick="t19pick(\''+r.uid+'\')">'+
      '<div class=lab><b>'+esc19(r.name||'مندوب')+'</b></div>'+
      '<div class=fig><div class=sh></div><div class=b></div><div class=h></div></div></div>'}
   h+='</div><div class=door><div class=dz></div><div class=dl>🚪 في الشارع</div></div>';
  }
  h+='<div class=row>';
  for(const r of atDesk){
   const s=(window.r14status&&r14status(r.uid))||{key:'off',label:'مش متصل',cls:'off'};
   h+='<div class="seat '+s.cls+(R19.sel===r.uid?' sel':'')+'" onclick="t19pick(\''+r.uid+'\')">'+
     '<div class=lab><b>'+esc19(r.name||'مندوب')+'</b><i><span class="tagm '+s.cls+'"></span>'+s.label+'</i></div>'+
     '<div class=desk></div><div class=fig><div class=sh></div><div class=b></div><div class=h></div></div></div>';
  }
  if(!atDesk.length)h+='<div class=empty>كل المناديب في الشارع دلوقتي 🚶</div>';
  h+='</div></div>';
  h+='<p class=r14muted>اللي في الشارع واقفين عند الباب، واللي في المكتب قاعدين. اضغط على أي مندوب تشوف شغله.</p>';
  /* خريطة صغيرة لآخر موقع */
  const withLoc=reps.map(r=>({r,L:loc(r.uid)})).filter(x=>x.L);
  h+='<div class=o3dm><h3>📍 آخر موقع معروف</h3>';
  if(!withLoc.length)h+='<p class=hint>مفيش مواقع مسجلة لسه. الموقع بيتسجل لما المندوب يسجل زيارة أو يفتح البرنامج ويسمح بالموقع.</p>';
  else{
   const lats=withLoc.map(x=>x.L.lat),lngs=withLoc.map(x=>x.L.lng);
   const mnla=Math.min.apply(null,lats),mxla=Math.max.apply(null,lats),mnlo=Math.min.apply(null,lngs),mxlo=Math.max.apply(null,lngs);
   const padla=(mxla-mnla)||0.02,padlo=(mxlo-mnlo)||0.02;
   h+='<div class=mp id=o3dmap>';
   for(const x of withLoc){
    const s=(window.r14status&&r14status(x.r.uid))||{cls:'off'};
    const top=100-((x.L.lat-(mnla-padla*0.2))/((mxla+padla*0.2)-(mnla-padla*0.2)))*100;
    const left=((x.L.lng-(mnlo-padlo*0.2))/((mxlo+padlo*0.2)-(mnlo-padlo*0.2)))*100;
    h+='<button class="pin '+s.cls+(R19.sel===x.r.uid?' on':'')+'" style="left:'+left.toFixed(1)+'%;top:'+top.toFixed(1)+'%" onclick="t19pick(\''+x.r.uid+'\')">'+esc19(x.r.name||'مندوب')+'</button>';
   }
   h+='</div>';
   h+='<p class=r14muted>الموقع بيتسجل <b>بس</b> والمندوب فاتح البرنامج (أو وقت ما يسجل زيارة). مفيش تتبع في الخلفية.</p>';
  }
  h+='</div>';
  setTimeout(()=>{try{
    const pts=withLoc.map(x=>{const s=(window.r14status&&r14status(x.r.uid))||{cls:'off'};
      return{uid:x.r.uid,name:x.r.name||'مندوب',lat:x.L.lat,lng:x.L.lng,
       color:s.cls==='on'?'#0f9d58':s.cls==='idle'?'#e8a33d':s.cls==='done'?'#6c7a99':'#a8b0c2'}});
    mountMap(pts)}catch(e){}},60);
  if(R19.sel){
   const r=reps.find(x=>x.uid===R19.sel);
   if(r){
    const s=(window.r14status&&r14status(r.uid))||{key:'off',label:'مش متصل',cls:'off',ago:''};
    const t=repStat(r.uid),L=loc(r.uid);
    h+='<div class=ofc><h3>'+esc19(r.name||'مندوب')+' <span class="pill '+s.cls+'">'+s.label+'</span></h3>'+
      '<div class=r14row><span class=r14g><b>النهاردة</b><small>'+t.vis+' زيارة · '+t.inv+' فاتورة · '+num19(t.coll)+' جنيه تحصيل</small>'+
      '<small>'+(s.ago?('آخر نبض '+s.ago):'مفيش نبض مسجل')+'</small>'+
      (L?'<small>📍 آخر موقع: '+ago19(L.at)+(L.seen?' (لما فتح البرنامج)':' (وقت الزيارة)')+' — <a href="https://www.google.com/maps?q='+L.lat+','+L.lng+'" target=_blank rel=noopener>افتح على الخريطة</a></small>':'<small class=hint>مفيش موقع مسجل</small>')+
      '</span></div>'+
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
