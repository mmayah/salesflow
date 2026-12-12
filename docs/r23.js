/* SalesFlow round 23: تحسين الإدخال بالكلام (r15).
   - المايك بيسجل جملة ورا جملة (continuous) بدل ما يقف عند أول سكتة، فالمندوب يقدر يتكلم
     «زرت صيدلية النور، خدت ٣ علب بيتبول، دفعت ٥٠٠، فاضل ٢٠٠» في نفس النفس.
   - الكلام بيظهر جوه الخانة وهو بيتكلم، وبيقف لوحده بعد دقيقتين أو لما يدوس وقف.
   - لو اسم العميل مش واضح، بيقترح أقرب ٥ عملاء بضغطة.
   - رسائل أوضح لأخطاء المايك (رفض الإذن / مفيش إنترنت / مش مدعوم).
   مفيش أي حفظ من غير تأكيد، ومفيش تغيير في شكل البيانات. */
(function(){
 const R23={sug:[],startedAt:0,note:''};
 const esc23=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const st=document.createElement('style');
 st.textContent='.v23{background:#fff;border:1px solid #d5dbe8;border-radius:12px;padding:10px;margin:10px 0}'+
  '.v23 h3{margin:0 0 6px;font-size:14.5px}'+
  '.v23 .pick{display:block;width:100%;text-align:right;background:#f7f9fc;border:1px solid #dde4f0;border-radius:9px;padding:10px;margin:6px 0;font-size:13.5px;font-family:inherit;color:#14213d}'+
  '.v23 .pick b{display:block;font-size:14px}.v23 .pick small{color:#5a6478;font-size:11.5px}'+
  '.v23 .live{background:#0b1f18;color:#eaf7f0;border-radius:9px;padding:9px 11px;font-size:13.5px;min-height:20px;margin:8px 0}'+
  '.v23 .tip{color:#5a6478;font-size:12px;line-height:1.7}';
 document.head.appendChild(st);
 const S15=()=>window.r15state||null;
 const srCtor=()=>window.SpeechRecognition||window.webkitSpeechRecognition||null;
 let rec=null,sess='',keep=false;

 function show(V15){
  const ta=document.getElementById('v15txt');
  const txt=[V15.text,sess].join(' ').replace(/\s+/g,' ').trim();
  if(ta&&document.activeElement!==ta)ta.value=txt;
  const lv=document.getElementById('v23live');
  if(lv)lv.textContent=txt||'بسمعك... اتكلم عادي';
 }
 function finish(V15){
  V15.listening=false;keep=false;
  const txt=[V15.text,sess].join(' ').replace(/\s+/g,' ').trim();
  V15.text=txt;sess='';
  if(txt&&window.r15parse){try{window.r15parse();return}catch(e){}}
  try{render()}catch(e){}
 }
 function start(V15){
  const C=srCtor();if(!C)return;
  try{
   rec=new C();rec.lang='ar-EG';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
   rec.onresult=ev=>{
    let fin='',inter='';
    for(let i=0;i<ev.results.length;i++){const r=ev.results[i];if(!r||!r[0])continue;
     if(r.isFinal)fin+=r[0].transcript+' ';else inter+=r[0].transcript+' '}
    sess=fin.replace(/\s+/g,' ').trim();
    if(inter)show(V15);
   };
   rec.onerror=ev=>{
    const e=(ev&&ev.error)||'';
    if(e==='no-speech'||e==='aborted')return;
    keep=false;V15.listening=false;
    V15.err=e==='not-allowed'||e==='service-not-allowed'
      ?'المايك مرفوض. من علامة القفل جنب اللينك فوق ← الأذونات ← الميكروفون ← اسمح، وبعدين جرّب تاني.'
      :e==='network'?'الصوت محتاج إنترنت. لو الشبكة ضعيفة اكتب الكلام في الخانة تحت — نفس النتيجة.'
      :'مشكلة في الصوت ('+e+'). اكتب الكلام في الخانة تحت، وهيشتغل عادي.';
    try{render()}catch(x){}
   };
   rec.onend=()=>{
    if(keep&&V15.listening){
     V15.text=[V15.text,sess].join(' ').replace(/\s+/g,' ').trim();sess='';
     if(Date.now()-R23.startedAt>120000){finish(V15);return}
     setTimeout(()=>{if(keep&&V15.listening)start(V15)},220);
     return;
    }
    finish(V15);
   };
   rec.start();
  }catch(e){
   keep=false;V15.listening=false;
   V15.err='مش قادر أشغل المايك: '+(e&&e.message?e.message:e)+'. اكتب الكلام في الخانة.';
   try{render()}catch(x){}
  }
 }
 window.t15mic=()=>{
  const V15=S15();if(!V15)return;
  const C=srCtor();
  if(!C){V15.err='المتصفح ده مش بيدعم الإدخال بالصوت. اكتب الكلام في الخانة تحت وهيشتغل بنفس الطريقة (ولو عايز الصوت، افتح البرنامج من Chrome).';try{render()}catch(e){}return}
  if(V15.listening){keep=false;try{rec&&rec.stop()}catch(e){};V15.listening=false;finish(V15);return}
  V15.text='';sess='';V15.parsed=null;V15.err='';R23.sug=[];
  V15.listening=true;keep=true;R23.startedAt=Date.now();
  try{render()}catch(e){}
  setTimeout(()=>start(V15),80);
 };

 /* اقتراح أقرب العملاء لو الاسم مش واضح */
 function suggest(text){
  const S=store(),t=String(text||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
  const toks=t.split(/[^\u0600-\u06FF0-9a-zA-Z]+/).filter(w=>w.length>2);
  const out=[];
  for(const a of (S.accounts||[])){
   const nm=String(a.name||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
   const parts=nm.split(/\s+/).filter(w=>w.length>2);
   let hit=0;
   for(const p of parts){const pp=p.replace(/^ال/,'');
    if(toks.some(w=>w===p||w===pp||(w.length>3&&pp.length>3&&(w.indexOf(pp)>=0||pp.indexOf(w)>=0))))hit++}
   if(hit)out.push({a,sc:hit/Math.max(parts.length,1)});
  }
  out.sort((x,y)=>y.sc-x.sc);
  return out.slice(0,5).map(x=>x.a);
 }
 window.t23pick=id=>{
  const V15=S15();if(!V15||!V15.parsed)return;
  V15.parsed.accId=Number(id);V15.err='';R23.sug=[];
  try{render()}catch(e){}
 };
 const _voice23=V.voice;
 V.voice=function(){
  const h=_voice23();
  const V15=S15();
  if(!V15)return h;
  let add='';
  if(V15.parsed&&!V15.parsed.accId){
   if(!R23.sug.length)R23.sug=suggest(V15.text);
   if(R23.sug.length){
    add+='<div class=v23><h3>يمكن تقصد العميل ده؟</h3>'+
     R23.sug.map(a=>'<button class=pick onclick="t23pick('+a.id+')"><b>'+esc23(a.name)+'</b>'+
      '<small>'+esc23((typeof TY!=='undefined'&&TY[a.type])||a.type||'')+(a.city?' · '+esc23(a.city):'')+'</small></button>').join('')+
     '</div>';
   }
  }
  if(V15.listening)add+='<div class=v23><div class=live id=v23live>بسمعك... اتكلم عادي</div>'+
   '<div class=tip>اتكلم عادي وهيكمل يسجل لحد ما تدوس «وقف التسجيل». لو سكت شوية بيكمل لوحده.</div></div>';
  if(!srCtor())add+='<div class=v23><div class=tip>على الآيفون الصوت ممكن ما يشتغلش في Safari. افتح اللينك من Chrome، والكتابة شغالة في كل الأحوال.</div></div>';
  return h+add;
 };
})();
