/* SalesFlow round 18: تقرير الأسبوع بالصوت.
   ملخص آخر ٧ أيام: مبيعات وتحصيل وزيارات لكل مندوب، مين أحسن ومين محتاج متابعة،
   وزرار 🔊 يقراه بصوت عربي من متصفح الموبايل (مجاني وشغال بدون إنترنت لو الجهاز عنده صوت عربي).
   لو الجهاز مفيهوش صوت عربي، الزرار بيتقفل والتقرير يفضل مكتوب. مفيش أي بيانات جديدة بتتكتب. */
(function(){
 const esc18=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const num18=x=>Number(x||0).toLocaleString('en',{maximumFractionDigits:0});
 const repMode18=()=>!!(window.isRep&&isRep());
 const st=document.createElement('style');
 st.textContent='.w18{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:12px;margin:10px 0;line-height:1.9}'+
  '.w18 b{color:#14213d}.w18 .row{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid #eef1f7;padding:6px 0;font-size:13.5px}'+
  '.w18 .row:last-child{border-bottom:0}'+
  '.w18b{background:#14213d;color:#fff;border:0;border-radius:10px;padding:12px 14px;font-size:15px;font-weight:700;font-family:inherit;margin:4px 4px 4px 0}'+
  '.w18b.g{background:#0f9d58}.w18b:disabled{background:#a8b0c2}';
 document.head.appendChild(st);
 if(typeof tabs!=='undefined')tabs.week='📊 تقرير الأسبوع';

 function range(){const T=new Date(),from=new Date(T-6*864e5);
  const iso=d=>d.toISOString().slice(0,10);return{from:iso(from),to:iso(T)}}
 function weekOf(S,r){
  const {from,to}=range();
  const inR=d=>String(d||'')>=from&&String(d||'')<=to;
  const inv=(S.invoices||[]).filter(v=>inR(v.date));
  const pay=(S.payments||[]).filter(v=>inR(v.date));
  const vis=(S.visits||[]).filter(v=>inR(v.date));
  const sales=inv.reduce((a,v)=>a+(+v.total||0),0),coll=pay.reduce((a,v)=>a+(+v.amount||0),0);
  return{name:r.name||'مندوب',sales,coll,vis:vis.length,inv:inv.length,
   target:0};
 }
 function collect(){
  if(repMode18()){const S=store();const w=weekOf(S,{name:(who18()||{}).name||'أنا'});return[w]}
  const reps=(window.r14reps&&r14reps())||[];
  return reps.map(r=>weekOf((window.r14state&&r14state(r.uid))||{},r)).filter(x=>x.sales||x.coll||x.vis);
 }
 function who18(){try{return JSON.parse(localStorage.getItem('sf.who')||'null')}catch(e){return null}}
 function text(){
  const {from,to}=range(),w=collect();
  if(!w.length)return 'مفيش حركة في الأسبوع ده لسه.';
  const ts=w.reduce((a,x)=>a+x.sales,0),tc=w.reduce((a,x)=>a+x.coll,0),tv=w.reduce((a,x)=>a+x.vis,0);
  let t='تقرير الأسبوع من '+from+' إلى '+to+'. ';
  t+='إجمالي المبيعات '+num18(ts)+' جنيه، والتحصيل '+num18(tc)+' جنيه، وعدد الزيارات '+tv+'. ';
  if(w.length>1){
   const best=w.slice().sort((a,b)=>b.sales-a.sales)[0];
   t+='أحسن مندوب في المبيعات '+best.name+' بـ '+num18(best.sales)+' جنيه. ';
   const weak=w.filter(x=>x.vis===0);
   if(weak.length)t+='محتاجين متابعة، مفيش زيارات مسجلة عند: '+weak.map(x=>x.name).join(' و ')+'. ';
  }
  const zero=w.filter(x=>x.sales===0);
  if(zero.length&&w.length>1)t+='مفيش مبيعات عند: '+zero.map(x=>x.name).join(' و ')+'.';
  return t;
 }
 function voices(){try{return window.speechSynthesis?speechSynthesis.getVoices():[]}catch(e){return[]}}
 function hasAr(){return voices().some(v=>String(v.lang||'').toLowerCase().indexOf('ar')===0)}
 window.t18say=()=>{
  if(!window.speechSynthesis)return alert('المتصفح ده مش بيدعم القراءة بالصوت');
  try{speechSynthesis.cancel()}catch(e){}
  const u=new SpeechSynthesisUtterance(text());
  u.lang='ar-EG';u.rate=0.95;
  const v=voices().find(x=>String(x.lang||'').toLowerCase().indexOf('ar')===0);if(v)u.voice=v;
  speechSynthesis.speak(u);
 };
 window.t18stop=()=>{try{speechSynthesis.cancel()}catch(e){}};
 window.t18wa=()=>{window.open('https://wa.me/?text='+encodeURIComponent(text()),'_blank')};
 V.week=function(){
  if(!repMode18()&&!(window.r14reps&&r14reps().length)&&window.r14pull){
   r14pull();return '<h3>📊 تقرير الأسبوع</h3><p class=hint>جاري تحميل بيانات المناديب...</p>'}
  const w=collect(),{from,to}=range();
  const ts=w.reduce((a,x)=>a+x.sales,0),tc=w.reduce((a,x)=>a+x.coll,0),tv=w.reduce((a,x)=>a+x.vis,0);
  let h='<h3>📊 تقرير الأسبوع</h3><p class=hint>من '+from+' إلى '+to+'</p>';
  h+='<div class=cards><div class=card>مبيعات<b>'+num18(ts)+'</b></div><div class=card>تحصيل<b>'+num18(tc)+'</b></div><div class=card>زيارات<b>'+tv+'</b></div></div>';
  const ar=hasAr();
  h+='<p><button class=w18b onclick="t18say()" '+(ar?'':'disabled title="مفيش صوت عربي على الجهاز"')+'>🔊 اسمع التقرير</button>'+
     '<button class="w18b g" onclick="t18wa()">📤 واتساب</button>'+
     '<button class="w18b" style="background:#6c7a99" onclick="t18stop()">⏹ وقف</button></p>';
  h+='<p class=r14muted>'+(ar?'الصوت بيشتغل من صوت الجهاز العربي — مجاني وشغال من غير نت.':'الجهاز ده مفيهوش صوت عربي للمتصفح، فالتقرير مكتوب بس.')+'</p>';
  h+='<div class=w18>';
  if(!w.length)h+='<p class=hint>مفيش حركة في الأسبوع ده.</p>';
  else h+=w.slice().sort((a,b)=>b.sales-a.sales).map(x=>'<div class=row><span><b>'+esc18(x.name)+'</b></span><span>مبيعات '+num18(x.sales)+' · تحصيل '+num18(x.coll)+' · زيارات '+x.vis+'</span></div>').join('');
  h+='</div>';
  if(w.length>1){const best=w.slice().sort((a,b)=>b.sales-a.sales)[0];
   h+='<div class=panel><b>أحسن مندوب:</b> '+esc18(best.name)+' ('+num18(best.sales)+' جنيه)<br>'+
      (w.filter(x=>x.vis===0).length?'<b class=over>مفيش زيارات:</b> '+w.filter(x=>x.vis===0).map(x=>esc18(x.name)).join('، '):'<b>كل المناديب سجلوا زيارات ✓</b>')+'</div>'}
  return h;
 };
 setTimeout(()=>{try{if(window.speechSynthesis)speechSynthesis.onvoiceschanged=()=>{if(cur==='week')render()}}catch(e){}},1000);
})();
