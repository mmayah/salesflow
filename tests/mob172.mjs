/* فحص 0.36.172 على الموبايل: حجز العملية · قوائم التخصصات · مرتجع الصيدلية · أهداف اللمس · التاريخ */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const W=390,H=844;
const DBG=Number(process.env.DBG||10221);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-172-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size='+W+','+H,'--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+m)};
const out={};

/* ---------- ١) حجز عملية: التاريخ/الجراح/التخدير/القيمة فاضية ---------- */
await ev(`(()=>{const s=store();
 if(!(s.doctors||[]).some(d=>String(d.spec||'').indexOf('تخدير')>=0)){s.doctors.push({id:990001,name:'د. هالة تخدير',spec:'تخدير',deleted:false})}
 if(!(s.doctors||[]).some(d=>String(d.spec||'').indexOf('جراح')>=0)){s.doctors.push({id:990002,name:'د. سامي جراحة',spec:'جراحة',deleted:false})}
 save(s);PK.or.pid=(s.patients||[])[0].id;go('or-new');return 1})()`);
await sleep(1200);
out.orLists=await ev(`(()=>{const a=[...document.querySelectorAll('select[name=surgeon] option')].map(o=>o.textContent).filter(t=>!/اختر|مفيش/.test(t));
 const b=[...document.querySelectorAll('select[name=anesth] option')].map(o=>o.textContent).filter(t=>!/اختر|مفيش/.test(t));
 return {surgeons:a,anesth:b,hasAddBtn:!!document.querySelector('button[onclick*=orAddAnesth]')}})()`);
const sSpec=await ev("JSON.stringify((store().doctors||[]).filter(d=>!d.deleted).map(d=>[d.name,String(d.spec||'')]))");
const specs=JSON.parse(sSpec||'[]');
const surgNames=specs.filter(x=>/جراح/.test(x[1])).map(x=>x[0]);
const anNames=specs.filter(x=>/تخدير/.test(x[1])).map(x=>x[0]);
ok(surgNames.length>0&&out.orLists.surgeons.length===surgNames.length&&out.orLists.surgeons.every(n=>surgNames.includes(n)),'قائمة الجراح = دكاترة تخصص الجراحة بس: '+JSON.stringify(out.orLists.surgeons));
ok(anNames.length>0&&out.orLists.anesth.length===anNames.length&&out.orLists.anesth.every(n=>anNames.includes(n)),'قائمة التخدير = دكاترة التخدير بس: '+JSON.stringify(out.orLists.anesth));
ok(out.orLists.hasAddBtn,'زرار «＋ دكتور تخدير» موجود');

const before=(await ev("(store().surgeries||[]).length"));
out.orSubmit=await ev(`(async()=>{
 const f=document.querySelector('form.fcard');
 const opSel=f.querySelector('[name=op]');
 if(opSel){const ov=([...opSel.options].filter(o=>o.value)[0]||{}).value;if(ov)opSel.value=ov}
 const sv=[...f.querySelectorAll('[name=surgeon] option')].filter(o=>o.value)[0];
 const av=[...f.querySelectorAll('[name=anesth] option')].filter(o=>o.value)[0];
 if(sv)f.querySelector('[name=surgeon]').value=sv.value;
 if(av)f.querySelector('[name=anesth]').value=av.value;
 /* 0.36.175: أي سعر مختلف عن القايمة بيسأل عن سبب — هنا بنسيب سعر القايمة */
 f.querySelector('[name=date]').value=TODAY();
 f.querySelector('[name=time]').value='10:30';
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,900));
 const sw=document.querySelector('.swal2-title,.swal2-html-container');
 return {title:sw?sw.textContent.trim().slice(0,80):'',count:(store().surgeries||[]).length,route:location.hash};
})()`);
ok(out.orSubmit.count===before+1,'حجز العملية اتحفظ من غير سعر (كان '+before+' بقى '+out.orSubmit.count+')'+(out.orSubmit.title?' · رسالة: '+out.orSubmit.title:''));

/* ---------- ١ب) إضافة دكتور تخدير وجراح من شاشة العملية (من الموبايل) ---------- */
await ev("PK.or.pid=(store().patients||[])[0].id;go('or-new');1");await sleep(1000);
const addRes=await ev(`(async()=>{
 const out={};
 const add=async(re,label)=>{
  const b=[...document.querySelectorAll('button')].find(x=>new RegExp(re).test(x.textContent));
  if(!b)return label+':no-btn';
  b.click();await new Promise(r=>setTimeout(r,500));
  const inp=document.querySelector('#p2in');if(!inp)return label+':no-prompt';
  inp.value='د. اختبار '+label+' 01000000000';
  document.querySelector('#p2ok').click();
  await new Promise(r=>setTimeout(r,1000));
  return label+':ok';
 };
 out.an=await add('دكتور تخدير','تخدير');
 out.su=await add('جراح','جراحة');
 const s=store();
 const an=(s.doctors||[]).filter(d=>/اختبار تخدير/.test(String(d.name||'')));
 const su=(s.doctors||[]).filter(d=>/اختبار جراحة/.test(String(d.name||'')));
 const anOpts=[...document.querySelectorAll('select[name=anesth] option')].map(o=>o.textContent);
 const suOpts=[...document.querySelectorAll('select[name=surgeon] option')].map(o=>o.textContent);
 out.anSaved=an.map(d=>({n:d.name,spec:d.spec,ph:d.phone||''}));
 out.suSaved=su.map(d=>({n:d.name,spec:d.spec,ph:d.phone||''}));
 out.anInList=anOpts.some(t=>/اختبار تخدير/.test(t));
 out.suInList=suOpts.some(t=>/اختبار جراحة/.test(t));
 return JSON.stringify(out);
})()`);
const ar=JSON.parse(addRes||'{}');
ok(ar.anSaved&&ar.anSaved.length===1&&ar.anSaved[0].spec==='تخدير'&&ar.anInList,'إضافة دكتور تخدير من الموبايل: '+JSON.stringify(ar.anSaved)+' · ظهر في القايمة: '+ar.anInList);
ok(ar.suSaved&&ar.suSaved.length===1&&ar.suSaved[0].spec==='جراحة'&&ar.suInList,'إضافة جراح من الموبايل: '+JSON.stringify(ar.suSaved)+' · ظهر في القايمة: '+ar.suInList);
ok((ar.anSaved&&ar.anSaved[0]&&ar.anSaved[0].ph==='01000000000'),'التليفون اتسجل مع الاسم');

/* ---------- ١ج) إضافة دكتور ما تمسحش الفورم ---------- */
const keep=await ev(`(async()=>{
 const f=document.querySelector('form.fcard');
 if(!f)return JSON.stringify({noForm:true});
 const opSel=f.querySelector('[name=op]');const opVal=opSel?([...opSel.options].filter(o=>o.value)[0]||{}).value:'';if(opSel&&opVal)opSel.value=opVal;
 const sv=[...f.querySelectorAll('[name=surgeon] option')].filter(o=>o.value)[0];
 if(sv)f.querySelector('[name=surgeon]').value=sv.value;
 const b=[...document.querySelectorAll('button')].find(x=>/دكتور تخدير/.test(x.textContent));
 b.click();await new Promise(r=>setTimeout(r,500));
 const inp=document.querySelector('#p2in');if(!inp)return JSON.stringify({noPrompt:true});
 inp.value='د. فورمة 01111111111';document.querySelector('#p2ok').click();
 await new Promise(r=>setTimeout(r,900));
 const f2=document.querySelector('form.fcard');
 return JSON.stringify({opVal:opVal,proc:f2&&f2.querySelector('[name=op]')?f2.querySelector('[name=op]').value:'',surgeon:f2?f2.querySelector('[name=surgeon]').value:'',
  inList:[...f2.querySelectorAll('[name=anesth] option')].some(o=>/فورمة/.test(o.textContent))});
})()`);
const kp=JSON.parse(keep||'{}');
ok(kp.proc&&kp.proc===kp.opVal,'إضافة دكتور ما مسحتش «العملية»: '+JSON.stringify(kp.proc)+' / '+JSON.stringify(kp.opVal));
ok(!!kp.surgeon,'إضافة دكتور ما مسحتش «الجراح»: '+JSON.stringify(kp.surgeon));
ok(kp.inList===true,'الدكتور الجديد ظهر في قايمة التخدير فورًا');

/* ---------- ١د) تعديل الميعاد بمنتقي حقيقي ---------- */
const ed=await ev(`(async()=>{
 const s=store();const a=(s.appts||[]).filter(x=>x.status==='waiting')[0];
 if(!a)return JSON.stringify({noAppt:true});
 window.apptEdit(a.id);
 await new Promise(r=>setTimeout(r,700));
 const dt=document.querySelector('#pd-date'),tm=document.querySelector('#pd-time');
 if(!dt)return JSON.stringify({noPicker:true});
 const nd=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
 dt.value=nd;tm.value='11:45';
 document.querySelector('#pd-ok').click();
 await new Promise(r=>setTimeout(r,700));
 /* اختيار الدكتور بيجي بعد المنتقي */
 const ds=document.querySelector('#p2sel');if(ds){document.querySelector('#p2ok').click();await new Promise(r=>setTimeout(r,700))}
 const c=document.querySelector('.swal2-confirm');if(c){c.click();await new Promise(r=>setTimeout(r,700))}
 const c2=document.querySelector('.swal2-confirm');if(c2){c2.click();await new Promise(r=>setTimeout(r,700))}
 const a2=store().appts.find(x=>+x.id===+a.id)||{};
 return JSON.stringify({old:a.date+' '+a.time,now:a2.date+' '+a2.time,want:nd+' 11:45'});
})()`);
const e2=JSON.parse(ed||'{}');
ok(e2.now===e2.want,'تعديل الميعاد بالمنتقي: من '+e2.old+' إلى '+e2.now+' (المطلوب '+e2.want+')');

/* ---------- ٢) مرتجع الصيدلية من الواجهة ---------- */
await ev(`(()=>{const s=store();const cand=(s.invoices||[]).filter(v=>(v.items||[]).some(it=>(+it.qty||0)>0)&&!s.returns.some(r=>+r.inv===+v.id));const inv=cand[0]||(s.invoices||[])[0];
 window.__invId=inv.id;go('pharmret-'+inv.id);return 1})()`);
await sleep(1200);
const invId=await ev("window.__invId");
const retBefore=await ev("(store().returns||[]).length");
const stockBefore=await ev("(()=>{const s=store(),it=(s.items||[])[0];return r2((s.moves||[]).filter(m=>m.item===it.id).reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0))})()");
out.ret=await ev(`(async()=>{
 const q=document.querySelector('input[name=q0]');
 if(!q)return {noInput:true};
 q.value='1';q.dispatchEvent(new Event('input',{bubbles:true}));
 const lbl=q.closest('td')?q.closest('td').getAttribute('data-l'):'';
 const btn=[...document.querySelectorAll('form.fcard button')].find(b=>/تسجيل المرتجع/.test(b.textContent));
 if(!btn)return {noBtn:true,lbl:lbl};
 btn.click();
 await new Promise(r=>setTimeout(r,900));
 /* لو ظهر تأكيد الرد النقدي — بنأكده زي ما المستخدم بيعمل */
 const c1=document.querySelector('.swal2-confirm');if(c1){c1.click();await new Promise(r=>setTimeout(r,900))}
 const c2=document.querySelector('.swal2-confirm');if(c2){c2.click();await new Promise(r=>setTimeout(r,900))}
 const sw=document.querySelector('.swal2-title');
 return {lbl:lbl,btn:btn.textContent.trim(),returns:(store().returns||[]).length,title:sw?sw.textContent.trim().slice(0,60):''};
})()`);
ok(!out.ret.noInput,'خانة الكمية موجودة · عنوانها: '+out.ret.lbl);
ok(!out.ret.noBtn,'زرار «تسجيل المرتجع» موجود: '+out.ret.btn);
ok(out.ret.returns===retBefore+1,'المرتجع اتسجل من الواجهة (كان '+retBefore+' بقى '+out.ret.returns+')');

/* ---------- ٣) أهداف اللمس + التاريخ ---------- */
await ev("PK.or.pid=(store().patients||[])[0].id;go('or-new');1");await sleep(1000);
const audit=await ev(`(()=>{const small=[];let total=0;
 document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[onclick],.chip,.cbtn,.st').forEach(el=>{
  const r=el.getBoundingClientRect();if(!r.width||!r.height)return;const st=getComputedStyle(el);
  if(st.visibility==='hidden'||st.display==='none'||+st.opacity===0)return;total++;
  if(r.height<43.5||r.width<43.5)small.push({t:(el.textContent||'').trim().slice(0,18),c:String(el.className||'').slice(0,20),w:Math.round(r.width),h:Math.round(r.height)})});
 const dh=[...document.querySelectorAll('.dfmt')].map(x=>x.textContent.trim()).filter(Boolean);
 return {total,smallCount:small.length,small:small.slice(0,8),dates:dh.slice(0,3)}})()`);
out.audit=audit;
ok(audit.smallCount===0,'أهداف اللمس < 44px: '+audit.smallCount+' من '+audit.total+(audit.smallCount?' — '+JSON.stringify(audit.small):''));
ok(audit.dates.length>0&&/=\s*\d{2}\/\d{2}\/\d{4}/.test(audit.dates[0]||''),'تلميح التاريخ: '+JSON.stringify(audit.dates[0]||''));
console.log(JSON.stringify(out,null,1));
try{ch.kill()}catch(e){}
console.log('===== فحص موبايل 0.36.172: '+(fails?fails+' فشل':'كله نجح')+' =====');
process.exit(fails?1:0);
