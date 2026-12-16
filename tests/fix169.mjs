/* فحص 0.36.169: مرتجع البيع النقدي = رد كاش (ممنوع مريض صفر) · طباعة كل تقارير الصيدلية · الرجوع من نسخة الأمان */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||10141);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-169-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4400);

const out=await ev(`(async()=>{
 const res={fails:[]};const bad=m=>res.fails.push(m);
 const us=usersStore();const adm=(us.users||[]).find(u=>u.role==='admin'||u.role==='dev');
 if(!adm)return {fatal:'مفيش مستخدم مدير'};
 localStorage.setItem('nahhas.session',JSON.stringify({u:adm.u,t:Date.now()}));

 /* ===== ١) مرتجع البيع النقدي ===== */
 const s=JSON.parse(JSON.stringify(store()));
 s.returns=[];s.refunds=[];s.pays=[];s.prepays=[];
 const it=(s.items||[]).find(i=>+i.sell>0)||{id:1,name:'صنف تجريبي',sell:10,buy:5};
 const inv={id:990001,no:'POS-990001',patient:0,pos:1,date:TODAY(),items:[{name:it.name,price:10,qty:3}],paid:30,vat:0,disc:0};
 s.invoices=[inv];
 s.moves=[{id:990001,item:it.id,type:'in',qty:10,date:TODAY(),note:'رصيد افتتاحي'},
  {id:990004,item:it.id,type:'out',qty:4,date:TODAY(),note:'صرف سابق',by:'اختبار'}];
 localStorage.setItem('nahhas.v1',JSON.stringify(s));
 const revOf=z=>{const M=accMap(z);let t=0;Object.keys(M).forEach(k=>{const a=(z.accounts||[]).find(x=>+x.id===+k);
  if(a&&String(a.code).slice(0,1)==='4')t=r2(t+((+M[k].cr||0)-(+M[k].dr||0)))});return t};
 const balOf=(z,code)=>{const a=accByCode(z,code);return a?r2(accBalOf(accMap(z),a.id)):null};
 const stockOf=(z,iid)=>r2((z.moves||[]).filter(m=>+m.item===+iid).reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0));
 const b={cash:cashOnHand(store()),rev:revOf(store()),pre:balOf(store(),'2105'),stock:stockOf(store(),it.id),dues:patDues(store())};
 const f=document.createElement('form');
 const i0=document.createElement('input');i0.name='q0';i0.value='1';f.appendChild(i0);
 const ir=document.createElement('input');ir.name='reason';ir.value='زيادة كمية';f.appendChild(ir);
 document.body.appendChild(f);
 window.ask=async()=>true;
 try{await window.pharmRetSave({preventDefault(){},target:f},990001)}catch(e){bad('pharmRetSave رمت خطأ: '+String(e&&e.message||e))}
 const a=store();
 const ret=(a.returns||[]).slice(-1)[0]||{},rf=(a.refunds||[]).slice(-1)[0]||{};
 const A={cash:cashOnHand(a),rev:revOf(a),pre:balOf(a,'2105'),stock:stockOf(a,it.id),dues:patDues(a)};
 res.pos={ret:{pos:ret.pos,patient:ret.patient,amt:ret.amt},refund:{pos:rf.pos,patient:rf.patient,amt:rf.amt},
  cashBefore:b.cash,cashAfter:A.cash,cashDelta:r2(A.cash-b.cash),revDelta:r2(A.rev-b.rev),
  preBefore:b.pre,preAfter:A.pre,stockBefore:b.stock,stockAfter:A.stock,
  invoiceRetUse:(a.invoices.find(v=>+v.id===990001)||{}).retUse||0,duesBefore:b.dues,duesAfter:A.dues};
 if(!(ret.pos===1&&+ret.patient===0))bad('المرتجع مش مسجل كبيع نقدي (pos=1, patient=0)');
 if(!(rf.pos===1&&+rf.patient===0))bad('مفيش رد نقدي مسجل للبيع النقدي');
 if(!(Math.abs(r2(A.cash-b.cash)+10)<0.01))bad('الخزينة ما نقصتش بقيمة المرتجع: '+r2(A.cash-b.cash));
 if(!(Math.abs(r2(b.rev-A.rev)-10)<0.01))bad('الإيراد ما اتعكسش: '+r2(b.rev-A.rev));
 if(b.pre!==A.pre)bad('حساب الدفعات المقدمة 2105 اتغير: '+b.pre+' → '+A.pre);
 if(!(A.stock===b.stock+1))bad('المخزون ما رجعش: '+b.stock+' → '+A.stock);
 if(+((a.invoices.find(v=>+v.id===990001)||{}).retUse||0)>0)bad('الفاتورة النقدية اتخصم منها رصيد مرتجع (أثر على ملف مريض)');
 if(JSON.stringify(b.dues)!==JSON.stringify(A.dues))bad('مستحق المرضى اتغير بعد مرتجع نقدي');
 // توازن الدفتر وسلبيات
 const M=accMap(a);let dr=0,cr=0;Object.keys(M).forEach(k=>{dr=r2(dr+(+M[k].dr||0));cr=r2(cr+(+M[k].cr||0))});
 res.pos.balance={dr,cr,diff:r2(dr-cr)};
 if(Math.abs(r2(dr-cr))>0.01)bad('الدفتر مش متوازن بعد مرتجع نقدي: '+r2(dr-cr));
 const negList=z=>{const MM=accMap(z);const out=[];Object.keys(MM).forEach(k=>{const ac=(z.accounts||[]).find(x=>+x.id===+k);if(!ac)return;
  const nat=ac.nature==='دائن'?-1:1;const v=r2(accBalOf(MM,+k)*nat);if(v<-0.005&&String(ac.code)!=='1100'&&String(ac.code)!=='1110')out.push(ac.code+':'+v)});return out};
 res.pos.negBefore=negList(JSON.parse(JSON.stringify(s)));
 res.pos.neg=negList(a);
 const fresh=res.pos.neg.filter(x=>!res.pos.negBefore.includes(x));
 if(fresh.length)bad('حسابات سالبة جديدة: '+fresh.join(' · '));

 /* ===== ٢) طباعة كل تقارير الصيدلية ===== */
 let printed=0,lastLen=0;
 window.accPrint=(html)=>{printed++;lastLen=String(html||'').length};
 const pErr=[];const tryP=(n,fn)=>{try{fn()}catch(e){pErr.push(n+': '+String(e&&e.message||e))}};
 const st=store();
 st.moves=st.moves||[];
 st.moves.push({id:990002,item:it.id,type:'out',qty:1,date:TODAY(),note:'إتلاف — تالف',by:'اختبار'});
 st.moves.push({id:990003,item:it.id,type:'out',qty:1,date:TODAY(),note:'صرف روشتة',by:'اختبار'});
 localStorage.setItem('nahhas.v1',JSON.stringify(st));
 tryP('printPharmDay',()=>printPharmDay(TODAY()));
 const dayOk={printed,lastLen};
 tryP('printPharmReturn',()=>printPharmReturn((store().returns||[]).slice(-1)[0].id));
 tryP('printDispense',()=>printDispense(990001));
 const rx=(store().rx||[])[0];
 if(rx)tryP('printRx',()=>printRx(rx.id));
 res.print={printed,lastLen,dayOk,errors:pErr};
 if(pErr.length)bad('طباعة الصيدلية: '+pErr.join(' | '));
 if(!(dayOk.printed>0&&dayOk.lastLen>300))bad('تقرير الصيدلية اليومي مطلعش ورقة ('+dayOk.printed+' · '+dayOk.lastLen+' حرف)');

 /* مسح كل دوال الطباعة — نمسك بس أخطاء «is not defined» الحقيقية */
 const refs=[];
 Object.keys(window).filter(k=>/^print[A-Z]/.test(k)).forEach(k=>{
  try{window[k]()}catch(e){const m=String(e&&e.message||e);if(/is not defined/.test(m))refs.push(k+': '+m)}});
 res.print.refErrors=refs;
 if(refs.length)bad('دوال طباعة فيها متغير غير معرّف: '+refs.join(' | '));

 /* ===== ٣) الرجوع من نسخة الأمان ===== */
 const A2=JSON.parse(JSON.stringify(store()));A2.patients=(A2.patients||[]).slice(0,2);
 localStorage.setItem('nahhas.v1',JSON.stringify(A2));
 const pre=bkPreSnapshot();
 const B2=JSON.parse(JSON.stringify(A2));B2.patients=[];
 localStorage.setItem('nahhas.v1',JSON.stringify(B2));
 window.ask=async()=>true;
 const btn=(function(){try{return String(VBkup()).indexOf('bkRestorePre')>0}catch(e){return false}})();
 try{await bkRestorePre()}catch(e){bad('bkRestorePre رمت خطأ: '+String(e&&e.message||e))}
 const after=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');
 let snapNow=null;try{snapNow=JSON.parse(JSON.parse(localStorage.getItem('nahhas.preRestore')).v1).patients.length}catch(e){}
 res.bk={preOk:pre.ok,buttonShown:btn,patientsAfter:(after.patients||[]).length,expect:(A2.patients||[]).length,newSnapshotPats:snapNow};
 if(!btn)bad('زرار «رجّع من نسخة الأمان» مش ظاهر في شاشة النسخ الاحتياطي');
 if(!((after.patients||[]).length===(A2.patients||[]).length))bad('الرجوع من نسخة الأمان مانجحش: '+(after.patients||[]).length+' بدل '+(A2.patients||[]).length);
 if(!(snapNow===0))bad('الوضع الحالي ما اتسجلش كنسخة أمان عكسية: '+snapNow);
 return res;
})()`);
console.log(JSON.stringify(out,null,1));
const fails=(out&&out.fails)||['no result'];
console.log(fails.length?('===== فحص 0.36.169: فشل — '+fails.join(' | ')):'===== فحص 0.36.169: كله نجح =====');
try{ch.kill()}catch(e){}
process.exit(fails.length?1:0);
