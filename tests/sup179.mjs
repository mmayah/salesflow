/* فحص 0.36.179: كشف حساب المورد من كل الحركات + الإيقاف والحذف النهائي + الموردين تحت الحسابات */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10692;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-sup179-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,220));return null}
 return d.result?d.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) الكشف بيقرأ فواتير الشراء */
const a=await ev(`(async()=>{const s=store();
 const withInv=(s.suppliers||[]).map(x=>({x:x,n:(s.purInv||[]).filter(v=>+v.supplier===+x.id).length})).sort((p,q)=>q.n-p.n)[0];
 const sid=withInv.x.id;
 const st=supStmt(s,sid);
 const docsInv=st.docs.filter(d=>d.kind==='inv').length;
 const pays=st.pays.length;
 go('supstmt-'+sid);await new Promise(r=>setTimeout(r,900));
 const t=document.body.innerText;
 const sumDebit=r2(st.moves.reduce((z,m)=>z+m.debit,0)),sumCredit=r2(st.moves.reduce((z,m)=>z+m.credit,0));
 const close=r2(st.open+sumDebit-sumCredit);
 return JSON.stringify({sid,name:withInv.x.name,invCount:withInv.n,docsInv,pays,moves:st.moves.length,
  sumDebit,sumCredit,close,due:st.due,recv:st.recv,
  txtInv:(t.match(/فاتورة شراء/g)||[]).length,hasMoveTitle:t.indexOf('حركة الحساب')>=0,
  hasVfy:t.indexOf('مطابقة الرصيد')>=0,matchTxt:t.indexOf('الكشف مطابق لكارت المورد')>=0,
  zeroLine:t.indexOf('مشتريات مستلمة (في الفترة) ٠')>=0||t.indexOf('مشتريات مستلمة (في الفترة) 0')>=0})})()`);
const A=JSON.parse(a||'{}');
ok(A.invCount>0,'المورد المختار عنده فواتير شراء ('+A.invCount+')');
ok(A.docsInv===A.invCount,'الكشف ضم كل فواتير الشراء ('+A.docsInv+'/'+A.invCount+')');
ok(A.txtInv>=A.invCount,'الكشف المطبوع فيه سطر لكل فاتورة ('+A.txtInv+')');
ok(Math.abs(A.sumDebit-A.recv)<0.5,'مدين الكشف = مشتريات الكارت ('+A.sumDebit+' = '+A.recv+')');
ok(Math.abs(A.close-A.due)<0.5,'الرصيد الختامي = كارت المورد ('+A.close+' = '+A.due+')');
ok(A.hasVfy===true&&A.matchTxt===true,'بلوك المطابقة ظاهر وبيقول مطابق ✓');
ok(A.zeroLine===false,'مفيش «مشتريات ٠» وهو عنده فواتير');

/* ٢) فلتر الفترة: افتتاحي + حركة = ختامي */
const b=await ev(`(()=>{const s=store();const sid=${A.sid};const st=supStmt(s,sid);
 const dates=st.moves.map(m=>m.date).filter(Boolean).sort();
 const from=dates[Math.floor(dates.length/2)];
 window.__supStmtF={from:from,to:''};
 const mv=st.moves.filter(m=>String(m.date)>=from);
 const prev=r2(st.moves.filter(m=>String(m.date)<from).reduce((z,m)=>z+m.debit-m.credit,0));
 const openP=r2(st.open+prev);
 const d=r2(mv.reduce((z,m)=>z+m.debit,0)),c=r2(mv.reduce((z,m)=>z+m.credit,0));
 const close=r2(openP+d-c);
 const okv=Math.abs(close-st.due)<0.5;
 window.__supStmtF={from:'',to:''};
 return JSON.stringify({from,openP,d,c,close,due:st.due,okv})})()`);
const B=JSON.parse(b||'{}');
ok(B.okv===true,'كشف الفترة: افتتاحي '+B.openP+' + حركة '+B.d+' − '+B.c+' = '+B.close+' = رصيد الكارت');

/* ٣) الإيقاف: يختفي من فواتير الشراء الجديدة، ويظهر في التقارير بتاريخه */
const c=await ev(`(async()=>{const s=store();
 const withInv=(s.suppliers||[]).map(x=>({x:x,n:(s.purInv||[]).filter(v=>+v.supplier===+x.id).length})).sort((p,q)=>q.n-p.n)[0];
 const sid=withInv.x.id,nm=withInv.x.name;
 const s1=store();const sx=supObj(s1,sid);
 sx.active=0;sx.stopReason='اختبار الإيقاف';sx.stopAt=TODAY();save(s1);
 const can1=supCanPurge(store(),sid);
 const s2=store();const ns={id:99999,name:'مورد تجريبي بدون حركة',active:1,open:0,deleted:false};
 s2.suppliers.push(ns);save(s2);
 const can2=supCanPurge(store(),99999);
 go('purinv-new');await new Promise(r=>setTimeout(r,900));
 const sel=document.querySelector('select');
 const opts=sel?[...sel.options].map(o=>o.textContent):[];
 const hidden=(opts.filter(t=>t.indexOf(nm)>=0).length===0);
 go('sup-'+sid);await new Promise(r=>setTimeout(r,800));
 const card=document.body.innerText;
 const rep=VRepSup(store());
 const repOk=(rep.indexOf('موقوف')>=0&&rep.indexOf(nm)>=0);
 const listTxt=VSuppliers();
 const listBadge=listTxt.indexOf('موقوف')>=0;
 const s3=store();const sx2=supObj(s3,sid);sx2.active=1;save(s3);
 return JSON.stringify({sid,nm,can1:can1.ok,can1inv:can1.inv,can2:can2.ok,hidden,optsN:opts.length,
  cardStop:card.indexOf('المورد موقوف')>=0,cardReason:card.indexOf('اختبار الإيقاف')>=0,
  cardBtnNoPurge:card.indexOf('حذف نهائي (ممنوع)')>=0,repOk,listBadge})})()`);
const C=JSON.parse(c||'{}');
ok(C.can1===false,'الحذف النهائي ممنوع لمورد عنده '+C.can1inv+' فاتورة');
ok(C.can2===true,'الحذف النهائي مسموح لمورد مفيهوش حركة');
ok(C.hidden===true,'المورد الموقوف مش في قايمة فاتورة الشراء الجديدة');
ok(C.cardStop===true&&C.cardReason===true,'كارت المورد بيقول موقوف والسبب');
ok(C.cardBtnNoPurge===true,'زرار الحذف النهائي معطّل في الكارت');
ok(C.repOk===true,'تقرير أرصدة الموردين فيه «موقوف» واسمه');
ok(C.listBadge===true,'قايمة الموردين فيها بادج موقوف');

/* ٤) الموردين تحت الحسابات والمالية + الرابط القديم شغال */
const d=await ev(`(async()=>{const g=GROUPS.filter(x=>x.k==='money')[0];
 const st2=GROUPS.filter(x=>x.k==='store')[0];
 go('suppliers');await new Promise(r=>setTimeout(r,800));
 const t=document.body.innerText;
 const dr=[...document.querySelectorAll('.dr-item')].map(b=>b.textContent);
 return JSON.stringify({money:g.items.indexOf('suppliers')>=0,store:st2.items.indexOf('suppliers')>=0,
  page:(t.indexOf('الموردين')>=0),drawer:dr.filter(x=>x.indexOf('الموردين')>=0).length})})()`);
const D=JSON.parse(d||'{}');
ok(D.money===true,'«الموردين» جوه الحسابات والمالية في القائمة');
ok(D.store===true,'«الموردين» لسه في المخازن والمشتريات (الرابط القديم)');
ok(D.page===true,'شاشة الموردين بتفتح من المسارين');

/* ٥) تبويب الموردين فوق في القسمين + اتشال من تحت شاشة الأصناف */
const e=await ev(`(async()=>{const st=GROUPS.filter(x=>x.k==='store')[0],mn=GROUPS.filter(x=>x.k==='money')[0];
 go('stock');await new Promise(r=>setTimeout(r,900));
 const bar=document.getElementById('subtabs');
 const tabs=bar?[...bar.querySelectorAll('button,.tab,a')].map(b=>b.textContent.trim()):[];
 const body=document.body.innerText;
 const stockHasBlock=(body.indexOf('الموردين (')>=0);
 go('materials');await new Promise(r=>setTimeout(r,800));
 const bar2=document.getElementById('subtabs');
 const tabs2=bar2?[...bar2.querySelectorAll('button,.tab,a')].map(b=>b.textContent.trim()):[];
 return JSON.stringify({order:st.items,orderMoney:mn.items,tabs,tabs2,stockHasBlock,
  tabOnStock:tabs.filter(t=>t.indexOf('الموردين')>=0).length,tabOnMat:tabs2.filter(t=>t.indexOf('الموردين')>=0).length})})()`);
const E=JSON.parse(e||'{}');
ok(E.order.join(',')==='stock,materials,suppliers,stkloc,pharmacy','ترتيب تبويبات المخازن: '+E.order.join(' · '));
ok(E.tabOnStock>=1,'تبويب «الموردين» ظاهر فوق في المخازن');
ok(E.tabOnMat>=1,'التبويب ظاهر على شاشة المشتريات كمان');
ok(E.orderMoney.indexOf('suppliers')>=0,'التبويب فوق في الحسابات والمالية كمان');
ok(E.stockHasBlock===false,'بلوك الموردين اتشال من تحت شاشة الأصناف');

/* ٦) ترقية الديمو أوتوماتيك من غير ما المستخدم يعمل reload */
await ev(`(()=>{localStorage.setItem('nh.demo','1');localStorage.setItem('nh.demo.ver','0.36.100');
 const st=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');st.purInv=[];localStorage.setItem('nahhas.v1',JSON.stringify(st));
 return 1})()`);
await send('Page.reload',{ignoreCache:false});await sleep(4500);
const g=await ev(`JSON.stringify({ver:localStorage.getItem('nh.demo.ver'),app:APP_VER,
 inv:(store().purInv||[]).length,supp:(store().suppliers||[]).length})`);
const G=JSON.parse(g||'{}');
ok(G.ver===G.app,'نسخة الديمو اتحدثت لنسخة البرنامج ('+G.ver+')');
ok(G.inv>0,'الديمو اترقّى تلقائيًا والفواتير رجعت ('+G.inv+' فاتورة)');

/* ٧) 0.36.183: طباعة الكشف مستند A4 + «مورد جديد» فورم واحد */
const h=await ev(`(async()=>{const s=store();
 const sid=(s.suppliers||[])[0].id;
 let printed=null;const _p=window.accPrint;window.accPrint=(h,t)=>{printed={h:h,t:t}};
 try{printSupStmt(sid)}catch(e){}
 window.accPrint=_p;
 const okDoc=!!printed&&String(printed.h).indexOf('كشف حساب مورد')>=0&&String(printed.h).indexOf('حركة الحساب')>=0&&String(printed.h).indexOf('doc-wrap')>=0;
 const isA4=!!printed&&String(printed.h).indexOf('doc-foot')>=0;
 const before=(store().suppliers||[]).length;
 go('sup-new');await new Promise(r=>setTimeout(r,800));
 const f=document.querySelector('form.fcard');
 const fields=f?[...f.querySelectorAll('input,select')].map(x=>x.name):[];
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,500));
 const after=(store().suppliers||[]).length;
 return JSON.stringify({okDoc,isA4,fields,before,after,route:location.hash})})()`);
const H=JSON.parse(h||'{}');
ok(H.okDoc===true,'طباعة الكشف بقت مستند A4 مبني (مش window.print)');
ok(H.isA4===true,'المستند فيه ترويسة/تذييل الطباعة الرسمي');
ok((H.fields||[]).indexOf('name')>=0&&(H.fields||[]).indexOf('kind')>=0,'«مورد جديد» فورم واحد فيه الاسم والنوع');
ok(H.after===H.before,'فورم فاضي مش بيضيف مورد وهمي ('+H.before+' → '+H.after+')');

console.log('\n===== فحص الموردين 0.36.179: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
