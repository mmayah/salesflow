/* الاختبار المحاسبي الآلي — بيتشغل قبل كل نشر. أي رقم مش متسق = فشل والنشر يتوقف. */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||10121);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-ac-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4400);

const raw=await ev(`(()=>{
 const out=[];
 const base=()=>{const s=JSON.parse(JSON.stringify(store()));
  s.invoices=[];s.pays=[];s.prepays=[];s.returns=[];s.refunds=[];s.expenses=[];s.compPays=[];s.moves=[];s.jrnl=[];
  s.charges=[];s.admissions=[];s.subs=[];s.purchases=[];s.supPays=[];s.pettyTx=[];s.closings=[];s.advances=[];
  s.cfg.vat={on:false,rate:0};
  s.patients=[{id:1,name:'مريض نقدي',no:'1',payerId:0,cover:''},{id:2,name:'مريض جهة',no:'2',payerId:9851,cover:''},{id:3,name:'مريض نقابة',no:'3',payerId:9852,cover:''}];
  s.payers=[{id:9851,name:'الدلتا',kind:'company',cover:10,disc:10,tariff:[],deleted:false},{id:9852,name:'النقابة',kind:'نقابة',cover:15,disc:15,tariff:[],deleted:false}];
  s.services=[{id:5001,name:'كشف',price:250,cat:'كشف',clinic:0,cc:0},{id:5002,name:'خدمة',price:100,cat:'خدمة',clinic:0,cc:0}];
  return s};
 const bal=(s,code)=>{const a=(s.accounts||[]).find(x=>String(x.code)===String(code));if(!a)return null;const b=r2(accBalOf(accMap(s),a.id));return a.nature==='دائن'?r2(-b):b};
 const sums=(s)=>{const M=accMap(s);let dr=0,cr=0;Object.keys(M).forEach(k=>{dr=r2(dr+(+M[k].dr||0));cr=r2(cr+(+M[k].cr||0))});return {dr,cr,diff:r2(dr-cr)}};
 const neg=(s)=>{const M=accMap(s);const bad=[];Object.keys(M).forEach(k=>{const a=(s.accounts||[]).find(x=>+x.id===+k);const b=accBalOf(M,+k);
  if(!a)return;const nat=a.nature==='دائن'?-1:1;const v=r2(b*nat);if(v<-0.005&&String(a.code)!=='1100'&&String(a.code)!=='1110')bad.push(a.code+':'+b)});return bad};
 const mkInv=(s,pid,items,extra)=>{const v=Object.assign({id:(s.invoices.length+1),no:'I'+(s.invoices.length+1),patient:pid,date:TODAY(),
   items:items.map(i=>({name:i[0],price:i[1],qty:i[2]||1})),disc:0,paid:0,created:Date.now()},extra||{});
  v.vat=invVatCalc(s,v.items);applyPayer(s,v);recalcVat(s,v);s.invoices.push(v);return v};
 const scen=(name,fn)=>{const s=base();const r=fn(s)||{};const sm=sums(s);
  out.push(Object.assign({name,balanced:Math.abs(sm.diff)<0.01,diff:sm.diff,
   acc:{ar1200:bal(s,'1200'),ar1210:bal(s,'1210'),vat2210:bal(s,'2210'),rev4100:bal(s,'4100'),liab2105:bal(s,'2105'),cash:bal(s,'1100')},
   negatives:neg(s)},r))};

 // ١ فاتورة نقدية مدفوعة
 scen('فاتورة نقدية 250 مدفوعة',s=>{const v=mkInv(s,1,[['كشف',250]]);v.paid=250;return {invTotal:invTotal(v)}});
 // ٢ فاتورة جهة بدون ضريبة
 scen('فاتورة جهة 250 (١٠٪)',s=>{const v=mkInv(s,2,[['كشف',250]]);return {share:v.compShare,patient:r2(invTotal(v)-v.compShare)}});
 // ٣ فاتورة جهة + ضريبة
 scen('فاتورة جهة 250 + ضريبة ١٤٪',s=>{s.cfg.vat={on:true,rate:14};const v=mkInv(s,2,[['كشف',250]]);return {total:invTotal(v),vat:v.vat,share:v.compShare,patient:r2(invTotal(v)-v.compShare)}});
 // ٤ مرتجع كامل على فاتورة جهة + ضريبة
 scen('مرتجع كامل لفاتورة جهة + ضريبة',s=>{s.cfg.vat={on:true,rate:14};const v=mkInv(s,2,[['كشف',250]]);
  const amt=invTotal(v);const cover=+v.cover||0;const vat=r2((+v.vat||0)*amt/amt);const net=r2(amt-vat);
  const payerPart=r2(net*cover/100);const patientAmt=r2(amt-payerPart);
  s.returns.push({id:1,inv:v.id,patient:2,date:TODAY(),amt,items:[{name:'كشف',price:250,qty:1}],payerPart,patientAmt});
  const cut=r2(Math.min(+v.compShare,payerPart));v.compShare=r2(v.compShare-cut);v.retCompCut=r2((+v.retCompCut||0)+cut);
  applyRetCredit(s,2);return {share:v.compShare,patientAmt}});
 // ٥ مرتجع جزئي
 scen('مرتجع جزئي 100 من فاتورة 250+100 (جهة)',s=>{s.cfg.vat={on:true,rate:14};const v=mkInv(s,2,[['كشف',250],['خدمة',100]]);
  const tot=invTotal(v);const amt=100+Math.round((+v.vat||0)*100/(250+100));const cover=+v.cover||0;
  const vat=r2((+v.vat||0)*amt/tot);const net=r2(amt-vat);const payerPart=r2(net*cover/100);const patientAmt=r2(amt-payerPart);
  s.returns.push({id:1,inv:v.id,patient:2,date:TODAY(),amt,items:[{name:'خدمة',price:100,qty:1}],payerPart,patientAmt});
  const cut=r2(Math.min(+v.compShare,payerPart));v.compShare=r2(v.compShare-cut);v.retCompCut=r2((+v.retCompCut||0)+cut);
  applyRetCredit(s,2);return {shareAfter:v.compShare,cut,amt}});
 // ٦ فاتورة جهة مدفوعة جزئيًا ثم مرتجع كامل
 scen('جهة مدفوعة جزئيًا 100 ثم مرتجع كامل',s=>{const v=mkInv(s,2,[['كشف',250]]);
  s.pays.push({id:1,invoice:v.id,amt:100,date:TODAY(),method:'cash',by:'t'});
  const amt=invTotal(v),cover=+v.cover||0,payerPart=r2((amt)*cover/100),patientAmt=r2(amt-payerPart);
  s.returns.push({id:1,inv:v.id,patient:2,date:TODAY(),amt,items:[{name:'كشف',price:250,qty:1}],payerPart,patientAmt});
  const cut=r2(Math.min(+v.compShare,payerPart));v.compShare=r2(v.compShare-cut);v.retCompCut=r2((+v.retCompCut||0)+cut);
  applyRetCredit(s,2);return {share:v.compShare,paid:100}});
 // ٦.ب جهة مدفوعة بالكامل ثم مرتجع بدون رد نقدي → رصيد للمريض
 scen('جهة مدفوعة بالكامل 285 ثم مرتجع بدون رد',s=>{s.cfg.vat={on:true,rate:14};const v=mkInv(s,2,[['كشف',250]]);
  v.paid=r2(invTotal(v)-(+v.compShare||0));
  const amt=invTotal(v),cover=+v.cover||0,vat=r2((+v.vat||0)),net=r2(amt-vat);
  const payerPart=r2(net*cover/100),patientAmt=r2(amt-payerPart);
  s.returns.push({id:1,inv:v.id,patient:2,date:TODAY(),amt,items:[{name:'كشف',price:250,qty:1}],payerPart,patientAmt});
  const cut=r2(Math.min(+v.compShare,payerPart));v.compShare=r2(v.compShare-cut);v.retCompCut=r2((+v.retCompCut||0)+cut);
  applyRetCredit(s,2);return {paid:v.paid,patientAmt}});
 // ٧ مرتجع نقدي
 scen('مرتجع نقدي 250',s=>{const v=mkInv(s,1,[['كشف',250]]);v.paid=250;
  s.returns.push({id:1,inv:v.id,patient:1,date:TODAY(),amt:250,items:[{name:'كشف',price:250,qty:1}],payerPart:0,patientAmt:250});
  s.refunds.push({id:1,inv:v.id,patient:1,amt:250,date:TODAY(),by:'t'});
  applyRetCredit(s,1);return {refunded:250}});
 // ٨ تحويل جهة
 scen('تحويل جهة من الدلتا للنقابة',s=>{const p=s.patients.find(x=>+x.id===3);p.payerId=9852;p.cover=15;
  const v=mkInv(s,3,[['كشف',250]]);return {cover:+v.cover,share:v.compShare}});
 return JSON.stringify(out)})()`);

const rows=JSON.parse(raw||'[]');
let fails=0;
for(const r of rows){
  const problems=[];
  if(!r.balanced)problems.push('مش متوازن (فرق '+r.diff+')');
  if(r.negatives&&r.negatives.length)problems.push('حسابات سالبة: '+r.negatives.join(','));
  if(problems.length)fails++;
  console.log((problems.length?'✖ ':'✔ ')+r.name+(problems.length?' — '+problems.join(' · '):'')
   +' | 1200='+r.acc.ar1200+' 1210='+r.acc.ar1210+' 2210='+r.acc.vat2210+' 4100='+r.acc.rev4100+' 2105='+r.acc.liab2105+' cash='+r.acc.cash);
}
// تحقق من قواعد ثابتة
const byName=Object.fromEntries(rows.map(r=>[r.name,r]));
const checks=[
 ['فاتورة جهة ١٠٪: 1210 = 25',byName['فاتورة جهة 250 (١٠٪)'].acc.ar1210===25],
 ['فاتورة جهة + ضريبة: 1210 = 25 و 2210 = 35',byName['فاتورة جهة 250 + ضريبة ١٤٪'].acc.ar1210===25&&byName['فاتورة جهة 250 + ضريبة ١٤٪'].acc.vat2210===35],
 ['مرتجع كامل: 1210 = 0 و 2210 = 0 و 4100 = 0',byName['مرتجع كامل لفاتورة جهة + ضريبة'].acc.ar1210===0&&byName['مرتجع كامل لفاتورة جهة + ضريبة'].acc.vat2210===0&&byName['مرتجع كامل لفاتورة جهة + ضريبة'].acc.rev4100===0],
 ['مرتجع كامل لفاتورة غير مدفوعة: مفيش رصيد للمريض (0)',byName['مرتجع كامل لفاتورة جهة + ضريبة'].acc.liab2105===0],
 ['مرتجع كامل لفاتورة مدفوعة: رصيد المريض = 260',byName['جهة مدفوعة بالكامل 285 ثم مرتجع بدون رد'].acc.liab2105===260],
 ['تحويل جهة: النسبة 15 والحصة 37.5',byName['تحويل جهة من الدلتا للنقابة'].cover===15&&byName['تحويل جهة من الدلتا للنقابة'].share===37.5],
];
for(const [t,ok] of checks){if(!ok)fails++;console.log((ok?'✔ ':'✖ ')+t)}

// فحص تطابق الدفتر مع شاشة الشركات على بيانات السيت الحقيقية
const live=await ev(`(()=>{const s=store();
 const a=(s.accounts||[]).find(x=>String(x.code)==='1210');
 const led=a?r2(accBalOf(accMap(s),a.id)):0;
 const scr=r2((s.payers||[]).reduce((t,py)=>t+Math.max(0,compDue(s,py.id).due||0),0));
 return JSON.stringify({led,scr,diff:r2(led-scr)})})()`);
const L=JSON.parse(live||'{}');
const liveOk=Math.abs(L.diff||0)<0.01;
if(!liveOk)fails++;
console.log((liveOk?'✔ ':'✖ ')+'دفتر 1210 = مستحق الجهات في شاشة الشركات ('+L.led+' / '+L.scr+(liveOk?'':' — فرق '+L.diff)+')');
console.log('===== الاختبار المحاسبي: '+rows.length+' سيناريو · '+(fails?fails+' فشل':'كله نجح')+' =====');
try{ch.kill()}catch(e){}
process.exit(fails?1:0);
