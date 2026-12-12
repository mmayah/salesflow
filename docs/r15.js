/* SalesFlow round 15: إدخال بالكلام.
   المندوب بيدوس مايك ويتكلم بالمصري: "زرت صيدلية النور، خدت ٣ علب بيتبول، دفعت ٥٠٠، فاضل ٢٠٠"
   البرنامج يفهم الكلام ويعرض مراجعة (العميل/الأصناف/المبلغ) — والمندوب يأكد قبل أي حفظ.
   الصوت بيشتغل من Web Speech API (Chrome). لو المتصفح مش داعمه، الكتابة شغالة عادي في نفس الشاشة.
   مفيش حفظ تلقائي من غير تأكيد، ومفيش أي تغيير في شكل البيانات القديمة. */
(function(){
 const V15={text:'',listening:false,parsed:null,err:'',note:'',supported:null};
 const esc15=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const ARD={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
 function norm(s){
  let t=String(s||'');
  t=t.replace(/[٠-٩۰-۹]/g,d=>ARD[d]||d);
  t=t.replace(/[\u064B-\u0652\u0670\u0640]/g,'');
  t=t.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ۀ/g,'ه');
  t=t.replace(/[^\w\u0600-\u06FF0-9.%\s]/g,' ');
  return t.replace(/\s+/g,' ').trim().toLowerCase();
 }
 const WN={واحد:1,واحده:1,اتنين:2,اثنين:2,اتنين:2,تلاته:3,تلاتة:3,تلات:3,ثلاثه:3,اربعه:4,اربعة:4,اربع:4,خمسه:5,خمسة:5,خمس:5,سته:6,ستة:6,سبعه:7,سبعة:7,سبع:7,تمانيه:8,تمانية:8,تمن:8,تسعه:9,تسعة:9,تسع:9,عشره:10,عشرة:10,عشرين:20,تلاتين:30,ثلاثين:30,اربعين:40,خمسين:50,ستين:60,سبعين:70,تمانين:80,تسعين:90,ميه:100,مية:100,مائه:100,ميتين:200,تلتميه:300,تلتماية:300,ربعميه:400,ربعماية:400,خمسميه:500,خمسماية:500,ستميه:600,ستماية:600,سبعميه:700,سبعماية:700,تمنميه:800,تمنماية:800,تسعميه:900,تسعماية:900,الف:1000,الفين:2000};
 function words2nums(t){return t.split(' ').map(w=>{const k=WN[w];return k!=null?String(k):w}).join(' ')}
 function lev(a,b){const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
  let prev=new Array(n+1);for(let j=0;j<=n;j++)prev[j]=j;
  for(let i=1;i<=m;i++){let cur=[i];for(let j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1))}prev=cur}
  return prev[n]}
 function toks(s){return norm(s).split(' ').filter(x=>x&&x.length>1&&!['في','من','على','عن','مع','الي','ده','دي','و','او','ثم','كان','عند','لي','له'].includes(x))}
 function nameScore(spoken,nm){
  const a=norm(spoken),b=toks(nm);if(!b.length)return 0;
  const sp=toks(spoken);let hit=0;
  for(const t of b){const tt=t.replace(/^ال/,'');
   if(sp.some(x=>x===t||x===tt||(x.length>3&&tt.length>3&&lev(x,tt)<=2)))hit++}
  const full=hit/b.length;
  let bonus=0;const nb=norm(nm);
  if(a.includes(nb))bonus=1;else if(nb.includes(a)&&a.length>5)bonus=.6;
  return full+bonus;
 }
 function bestMatch(spoken,list){
  let best=null,bs=0;
  for(const x of list){const s=nameScore(spoken,x.name||'');if(s>bs){bs=s;best=x}}
  return bs>=0.5?{x:best,score:bs}:null;
 }
 const UNITS=['علبه','علب','عبوه','عبوات','كرتونه','كراتين','شريط','اشرطه','باكو','بواكي','زجاجه','زجاجات','امبول','امبولات','قطعه','قطع','وحده'];
 const VISITW=['زرت','زياره','عديت','روحت','مرور','شوفت','قابلت','فاتت','عدي'];
 const INVW=['خد','خدت','اخد','طلب','طلبت','فاتوره','باع','بعت','اشترى','اشتري','توريد','سلمت'];
 const PAYW=['دفع','دفعت','حصلت','قبضت','سددت','سداد','تحصيل','استلمت'];
 const REMW=['فاضل','الباقي','باقي','متبقي','لسه','عليه'];
 function parse(text){
  const raw=String(text||'');const t=words2nums(norm(raw));
  const S=store();
  const accs=S.accounts||[],prods=S.products||[];
  const am=bestMatch(t,accs);
  const p=norm(t);
  const has=(arr)=>arr.some(w=>(' '+p+' ').includes(' '+w+' '));
  const res={accId:am?am.x.id:null,accName:am?am.x.name:'',accScore:am?am.score:0,
   visit:has(VISITW),invoice:has(INVW),pay:has(PAYW),items:[],paid:null,remaining:null,discount:null,text:raw};
  /* الأصناف والكميات */
  const words=t.split(' ');
  for(const pr of prods){
   const pt=toks(pr.name);if(!pt.length)continue;
   let idx=-1;
   for(let i=0;i<words.length;i++){
    for(const tk of pt){const tt=tk.replace(/^ال/,'');
     if(words[i]===tk||words[i]===tt||(words[i].length>3&&tt.length>3&&lev(words[i],tt)<=2)){idx=i;break}}
    if(idx>=0)break;
   }
   if(idx<0)continue;
   let qty=null;
   for(let j=idx-1;j>=Math.max(0,idx-3);j--){
    if(/^\d+(\.\d+)?$/.test(words[j])){qty=+words[j];break}
    if(UNITS.includes(words[j]))continue;
    if(VISITW.includes(words[j])||INVW.includes(words[j]))break;
   }
   res.items.push({product_id:pr.id,name:pr.name,qty:qty||1});
   res.invoice=true;
  }
  /* المبالغ */
  const numAfter=(ws)=>{for(let i=0;i<words.length;i++){if(ws.includes(words[i])){for(let j=i+1;j<Math.min(words.length,i+4);j++){if(/^\d+(\.\d+)?$/.test(words[j]))return +words[j]}}}return null};
  res.paid=numAfter(PAYW);
  res.remaining=numAfter(REMW);
  const dm=p.match(/خصم\s*(\d+)\s*%?/);if(dm)res.discount=+dm[1];
  if(res.paid!=null||res.remaining!=null)res.pay=true;
  return res;
 }
 window.t15parse=()=>{V15.err='';try{V15.parsed=parse(V15.text);if(!V15.parsed.accId)V15.err='مش لاقي اسم العميل في الكلام. اكتب اسمه زي ما هو في العملاء.'}catch(e){V15.err='مش فاهم الكلام ده، جرّب تكتبه بطريقة تانية.';V15.parsed=null}render()};
 window.t15set=(k,v)=>{if(!V15.parsed)return;V15.parsed[k]=k==='accId'?Number(v):v;render()};
 window.t15qty=(i,v)=>{if(!V15.parsed)return;V15.parsed.items[i].qty=Number(v)||0;render()};
 window.t15reset=()=>{V15.text='';V15.parsed=null;V15.err='';render()};

 /* ---------- الصوت ---------- */
 const srCtor=()=>window.SpeechRecognition||window.webkitSpeechRecognition||null;
 let rec=null;
 window.t15txt=v=>{V15.text=v};
 window.t15mic=()=>{
  const C=srCtor();
  if(!C){V15.err='المتصفح ده مش بيدعم الإدخال بالصوت. اكتب الكلام في الخانة تحت وهيشتغل عادي.';render();return}
  if(V15.listening){try{rec&&rec.stop()}catch(e){}V15.listening=false;render();return}
  try{
   rec=new C();rec.lang='ar-EG';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;
   V15.text='';V15.err='';V15.parsed=null;V15.listening=true;render();
   rec.onresult=ev=>{let s='';for(let i=0;i<ev.results.length;i++)s+=ev.results[i][0].transcript+' ';
    V15.text=s.trim();const ta=document.getElementById('v15txt');if(ta)ta.value=V15.text};
   rec.onerror=ev=>{V15.listening=false;
    V15.err=ev.error==='not-allowed'?'المايك مرفوض. اسمح للموقع بالميكروفون من إعدادات المتصفح.':ev.error==='no-speech'?'مسمعتش حاجة، جرّب تاني واتكلم أقرب للمايك.':'مشكلة في الصوت ('+ev.error+'). اكتب الكلام بدل ما تتكلم.';
    render()};
   rec.onend=()=>{V15.listening=false;if(V15.text&&V15.text.trim()){try{V15.parsed=parse(V15.text);if(!V15.parsed.accId)V15.err='مش لاقي اسم العميل في الكلام. صحّح الاسم في الخانة.'}catch(e){}}render()};
   rec.start();
  }catch(e){V15.listening=false;V15.err='مش قادر أشغل المايك: '+(e&&e.message?e.message:e);render()}
 };

 /* ---------- الحفظ بعد المراجعة ---------- */
 function who15(){try{return JSON.parse(localStorage.getItem('sf.who')||'null')}catch(e){return null}}
 function myRepId(S){const w=who15();const r=(S.reps||[]).find(x=>w&&x.name&&String(x.name).trim()===String(w.name).trim());
  return r?r.id:((S.reps&&S.reps[0])?S.reps[0].id:'')}
 window.t15confirm=()=>{
  const p=V15.parsed;if(!p||!p.accId){alert('اختار العميل الأول');return}
  if(!p.visit&&!p.items.length&&p.paid==null&&p.remaining==null){alert('مفيش حاجة تتسجل — اتكلم عن زيارة أو أصناف أو مبلغ');return}
  const S=store(),T=iso(new Date()),at=new Date().toISOString(),rid=myRepId(S);
  const acc=(S.accounts||[]).find(a=>a.id==p.accId)||{};
  let did=[];
  if(p.visit||(!p.items.length&&p.paid==null)){
   S.visits=S.visits||[];
   S.visits.push({id:nid(S,'visits'),account_id:p.accId,rep_id:rid,date:T,purpose:p.pay?'collect':(p.items.length?'offer':'visit'),
    note:String(V15.text||'').slice(0,140),next:'',done:0,at});
   did.push('زيارة');
  }
  if(p.paid!=null&&p.paid>0){
   S.payments=S.payments||[];
   S.payments.push({id:nid(S,'payments'),account_id:p.accId,amount:+p.paid,date:T,note:'تحصيل بالكلام',at});
   did.push('تحصيل '+p.paid);
  }
  save(S);
  if(p.items.length){
   const items=p.items.filter(i=>i.qty>0).map(i=>{
    const pr=(S.products||[]).find(x=>x.id==i.product_id)||{};
    let price=null;try{price=typeof specPrice==='function'?specPrice(S,p.accId,i.product_id):null}catch(e){}
    if(price==null)price=Number(pr.price)||0;
    return{product_id:i.product_id,qty:i.qty,price,expiry:pr.expiry||'',batch:pr.batch||'',total:+(i.qty*price).toFixed(2)};
   });
   if(items.length){
    draft={account_id:p.accId,rep_id:rid,dist:(S.cfg&&S.cfg.dist)||'',date:T,
     discount:(typeof accDisc==='function'?accDisc(acc):0),items,reg:true,pend:{}};
    V15.text='';V15.parsed=null;
    try{saveInv();did.push('فاتورة');return}catch(e){}
   }
  }
  V15.text='';V15.parsed=null;
  alert('✅ اتسجل: '+did.join(' + '));
  render();
 };

 /* ---------- الشاشة ---------- */
 V.voice=function(){
  const S=store(),C=srCtor();
  let h='<h3>🎙 اتكلم وأنا أسجل</h3>';
  h+='<p class=hint>اضغط المايك واتكلم بالمصري: «زرت صيدلية النور، خدت ٣ علب بيتبول، دفعت ٥٠٠، فاضل ٢٠٠». هعرض عليك اللي فهمته، وتراجع وتأكد قبل أي حفظ.</p>';
  if(!C)h+='<div class=panel><b>الصوت مش مدعوم في المتصفح ده.</b><br><small class=hint>الكتابة شغالة عادي — اكتب نفس الجملة في الخانة وهيشتغل بنفس الطريقة.</small></div>';
  h+='<button class="r14big" style="background:'+(V15.listening?'#c62828':'#14213d')+'" onclick="t15mic()">'+(V15.listening?'⏹ وقف التسجيل':'🎙 اتكلم دلوقتي')+'</button>';
  if(V15.listening)h+='<p class=r14muted style="text-align:center">بسمعك... اتكلم عادي</p>';
  h+='<label class=fcap>الكلام (تقدر تعدله أو تكتبه بنفسك)</label>';
  h+='<textarea id=v15txt rows=3 oninput="t15txt(this.value)" placeholder="مثال: زرت صيدلية النور خدت ٣ علب بيتبول دفعت ٥٠٠ فاضل ٢٠٠" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cfd6e6;border-radius:10px;font-family:inherit;font-size:14px">'+esc15(V15.text)+'</textarea>';
  h+='<button class=add onclick="t15parse()">افهم الكلام</button> <button class="add grey" onclick="t15reset()">مسح</button>';
  if(V15.err)h+='<p class=over>'+esc15(V15.err)+'</p>';
  const p=V15.parsed;
  if(p){
   const accOpts15=(S.accounts||[]).map(a=>'<option value="'+a.id+'" '+(a.id==p.accId?'selected':'')+'>'+esc15(a.name)+'</option>').join('');
   h+='<div class=ofc><h3>اللي فهمته — راجعه</h3>';
   h+='<label class=fcap>العميل</label><select onchange="t15set(\'accId\',this.value)">'+accOpts15+'</select>';
   h+='<p>هيتسجل: '+(p.visit?'زيارة ':'')+(p.items.length?'فاتورة ('+p.items.length+' صنف) ':'')+(p.paid!=null?'تحصيل '+p.paid+' جنيه':'')+(p.remaining!=null?' — فاضل '+p.remaining:'')+'</p>';
   if(p.items.length){
    h+='<table><tr><th>الصنف</th><th>العدد</th><th>سعر</th><th>الإجمالي</th></tr>';
    let tot=0;
    p.items.forEach((i,ix)=>{const pr=(S.products||[]).find(x=>x.id==i.product_id)||{};
     let price=null;try{price=typeof specPrice==='function'?specPrice(S,p.accId,i.product_id):null}catch(e){}
     if(price==null)price=Number(pr.price)||0;tot+=price*i.qty;
     h+='<tr><td>'+esc15(i.name)+'</td><td><input type=number min=1 step=1 value="'+i.qty+'" onchange="t15qty('+ix+',this.value)" style="width:70px"></td><td>'+price+'</td><td>'+(price*i.qty).toFixed(2)+'</td></tr>'});
    h+='<tr><th>الإجمالي</th><th></th><th></th><th>'+tot.toFixed(2)+'</th></tr></table>';
    if(p.paid!=null&&p.remaining!=null&&Math.abs(tot-(p.paid+p.remaining))>1)
     h+='<p class=hint>إجمالي الأصناف '+tot.toFixed(2)+' والمبلغ اللي قلته '+(p.paid+p.remaining)+'. الفاتورة هتتسجل بالإجمالي، والتحصيل بالمبلغ اللي دفعته.</p>';
   }
   h+='<p class=r14muted>المدفوع: '+(p.paid!=null?p.paid+' جنيه':'—')+' · الفاضل: '+(p.remaining!=null?p.remaining+' جنيه':'—')+'</p>';
   h+='<button class=r14tbtn onclick="t15confirm()">✅ تأكيد وتسجيل</button></div>';
  }
  return h;
 };
 /* exports for round 23 (تحسين الصوت) */
 window.r15state=V15;window.r15parse=t15parse;
})();
