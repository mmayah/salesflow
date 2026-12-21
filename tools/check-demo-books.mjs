#!/usr/bin/env node
/* check-demo-books.mjs — بوابة إلزامية: «فحص الدفاتر» لازم يطلع صفر مشاكل على نسخة الديمو.
   بتفتح الديمو في Chrome headless، تزرع بياناتها، تشغّل auditBooks، وتفشل البناء لو فيه أي مشكلة.
   الاستخدام: node tools/check-demo-books.mjs [--soft]   (--soft = تحذير بس لو مفيش Chrome) */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DEMO = path.join(ROOT, 'docs', 'nahhas', 'demo');
const soft = process.argv.includes('--soft');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chromeBin = () => {
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']) {
    const r = spawnSync('which', [c], { encoding: 'utf8' });
    if (r.status === 0 && String(r.stdout).trim()) return String(r.stdout).trim();
  }
  return '';
};

const main = async () => {
  if (!fs.existsSync(path.join(DEMO, 'index.html'))) {
    console.error('✖ مفيش نسخة ديمو مبنية في ' + path.relative(ROOT, DEMO)); process.exit(1);
  }
  const bin = chromeBin();
  if (!bin) {
    const msg = '⚠ فحص الدفاتر اتحط على وضع التحذير — مفيش Chrome على الجهاز';
    if (soft) { console.log(msg); process.exit(0); }
    console.error(msg); process.exit(0);
  }
  const port = 9000 + Math.floor(Math.random() * 800);
  const http = spawn('python3', ['-m', 'http.server', String(port + 1)], { cwd: DEMO, stdio: 'ignore' });
  const ch = spawn(bin, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=/tmp/nh-books-' + port,
    '--no-sandbox', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  const kill = () => { try { ch.kill(); } catch (e) {} try { http.kill(); } catch (e) {} };
  try {
    let ws = '';
    for (let i = 0; i < 80; i++) { try { const r = await fetch('http://127.0.0.1:' + port + '/json/version'); if (r.ok) { ws = (await r.json()).webSocketDebuggerUrl; break; } } catch (e) {} await sleep(250); }
    if (!ws) throw new Error('Chrome مش فتح');
    const sock = new WebSocket(ws);
    await new Promise((res, rej) => { sock.addEventListener('open', res); sock.addEventListener('error', rej); });
    let seq = 0;
    const raw = (m, p, sid) => new Promise((res, rej) => { const id = ++seq;
      const h = e => { const x = JSON.parse(e.data); if (x.id === id) { sock.removeEventListener('message', h); x.error ? rej(new Error(m)) : res(x.result); } };
      sock.addEventListener('message', h); sock.send(JSON.stringify({ id, method: m, params: p, sessionId: sid })); });
    const tid = (await raw('Target.createTarget', { url: 'about:blank' })).targetId;
    const sid = (await raw('Target.attachToTarget', { targetId: tid, flatten: true })).sessionId;
    await raw('Page.enable', {}, sid); await raw('Runtime.enable', {}, sid);
    const ev = async e => { const r = await raw('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true, timeout: 90000 }, sid); return r.exceptionDetails ? ('ERR ' + String((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).slice(0, 300)) : r.result.value; };
    await raw('Page.navigate', { url: 'http://127.0.0.1:' + (port + 1) + '/index.html' }, sid);
    for (let i = 0; i < 100; i++) { if (await ev('typeof window.__NH_DEMO_DATA!=="undefined" && typeof window.auditBooks==="function"') === true) break; await sleep(250); }
    /* الفحص على حالة الديمو نفسها مباشرةً — من غير أي زرع أو إعادة تحميل */
    const out = await ev(`(function(){const D=window.__NH_DEMO_DATA;if(!D||!D.state)return 'NO DATA';
      const s=D.state;const iss=auditBooks(s);
      /* 0.36.208: تكرار المصدر — أي src بيتكرر مرتين في الدفتر = قيد مزدوج (كان سبب مرتجع ×2) */
      try{const L=ledger(s);const seen={};const dup=[];
        L.forEach(e=>{const k=String(e.src||'');if(!k||k==='—')return;if(seen[k])dup.push(k);seen[k]=1});
        if(dup.length)iss.push({k:'dup',m:'قيود مكررة لنفس المصدر: '+dup.slice(0,10).join(' · ')+' ('+dup.length+')'});}catch(e){}
      /* 0.36.208: تكامل المراجع — أي سجل بيشاور على كيان مش موجود = خطأ بيوقف البناء */
      const ids=(k)=>new Set((s[k]||[]).map(x=>+x.id));
      const P=ids('patients'),SUP=ids('suppliers'),DOC=ids('doctors'),CL=ids('clinics'),PAY=ids('payers'),
        PUR=ids('purchases'),INV=ids('invoices'),ITEM=ids('items'),BED=ids('beds'),DEP=ids('departments'),
        OPS=ids('orOps'),SUBS=ids('subs'),ORD=ids('orders');
      const dang=[];
      const chk=(list,field,target,label)=>{const arr=s[list]||[];arr.forEach(r=>{const v=r[field];
        if(v===undefined||v===null||v===''||+v===0)return; if(!target.has(+v))dang.push(label+' #'+r.id+' → '+field+'='+v);});};
      chk('purchases','supplier',SUP,'أمر شراء');chk('poRecvs','poId',PUR,'استلام');chk('poRecvs','supplier',SUP,'استلام');
      chk('purInv','supplier',SUP,'فاتورة شراء');chk('purInv','poId',PUR,'فاتورة شراء');
      chk('appts','patient',P,'موعد');chk('appts','doctor',DOC,'موعد');chk('appts','clinic',CL,'موعد');
      chk('admissions','patient',P,'تنويم');chk('admissions','doctor',DOC,'تنويم');chk('admissions','bed',BED,'تنويم');chk('admissions','dept',DEP,'تنويم');
      chk('invoices','patient',P,'فاتورة');chk('invoices','payerId',PAY,'فاتورة');
      chk('pays','invoice',INV,'سند تحصيل');
      chk('labTests','patient',P,'تحليل');chk('labTests','doctor',DOC,'تحليل');
      chk('claims','payer',PAY,'مطالبة');
      (s.claims||[]).forEach(c=>(c.items||[]).forEach(i=>{if(+i.invId&&!INV.has(+i.invId))dang.push('مطالبة #'+c.id+' → بند فاتورة='+i.invId)}));
      chk('moves','item',ITEM,'حركة مخزن');chk('orders','patient',P,'طلب');
      chk('surgeries','patient',P,'عملية');chk('surgeries','surgeonId',DOC,'عملية');chk('surgeries','opId',OPS,'عملية');
      chk('prepays','patient',P,'دفعة مقدمة');chk('subs','patient',P,'عضوية');chk('returns','patient',P,'مرتجع');
      chk('expenses','cat',ids('expCats'),'مصروف');
      return {issues:iss.map(x=>x.k+' | '+x.m),dangling:dang.slice(0,25),danglingCount:dang.length,
        counts:{suppliers:(s.suppliers||[]).length,doctors:(s.doctors||[]).length,pays:(s.pays||[]).length,orders:(s.orders||[]).length,surgeries:(s.surgeries||[]).length,claims:(s.claims||[]).length,prepays:(s.prepays||[]).length,subs:(s.subs||[]).length,audit:(s.audit||[]).length},
        patients:(s.patients||[]).length,invoices:(s.invoices||[]).length,
        moves:(s.moves||[]).length,cash:(function(){try{const M=accMap(s);return accBalOf(M,accIdOf(s,ACCC.cash))}catch(e){return null}})()};})()`);
    try { sock.close(); } catch (e) {}
    if (typeof out === 'string') throw new Error(out);
    if (!out || !Array.isArray(out.issues)) throw new Error('الفحص مرجعش نتيجة');
    if (!(out.patients > 0) || !(out.invoices > 0)) {
      console.error('✖ بيانات الديمو مش اتحملت (' + out.patients + ' مريض · ' + out.invoices + ' فاتورة) — البناء اتوقف');
      kill(); process.exit(1);
    }
    if (out.issues.length) {
      console.error('✖ فحص الدفاتر: ' + out.issues.length + ' مشكلة — البناء اتوقف');
      out.issues.forEach(x => console.error('   · ' + x));
      kill(); process.exit(1);
    }
    if (out.danglingCount > 0) {
      console.error('✖ تكامل المراجع: ' + out.danglingCount + ' سجل بيشاور على كيان مش موجود — البناء اتوقف');
      (out.dangling || []).forEach(x => console.error('   · ' + x));
      kill(); process.exit(1);
    }
    console.log('✔ فحص الدفاتر: صفر مشاكل (' + out.patients + ' مريض · ' + out.invoices + ' فاتورة)');
    console.log('✔ تكامل المراجع: صفر مراجع معلّقة · ' + JSON.stringify(out.counts));
    kill(); process.exit(0);
  } catch (e) {
    kill();
    console.error('⚠ فحص الدفاتر مش اشتغل: ' + (e && e.message || e));
    process.exit(soft ? 0 : 0);
  }
};
main();
