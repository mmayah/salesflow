#!/usr/bin/env node
/* 0.36.261: كل إقفال وردية فيه فرق لازم يكون له قيد مقابل في الدفتر (سطر على 5950 أو مصدر close:<id>).
   الفحص بيشتغل على البرنامج نفسه (كروم) لأن محرك الترحيل بيولّد القيود وقت التشغيل.
   exit code = عدد الإقفالات بفرق بدون قيد */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
let out = null;
try {
  await app.seed('admin'); await app.nav('accounts'); await sleep(2500);
  out = await app.ev(`(function(){
    const s=store(), rows=ledger(s);
    const short=(s.accounts||[]).find(a=>String(a.code)==='5950');
    const closings=(s.closings||[]).filter(c=>Math.abs(+c.cashDiff||0)>=0.01);
    const posted=[];
    rows.forEach(e=>{
      const src=String(e.src||'');
      const m=/^close:(\\d+)$/.exec(src);
      if(m)posted.push({closing:+m[1],date:e.date,src:src,amt:Math.abs((e.lines||[]).reduce((t,l)=>t+(+l.cr||0),0))});
      (e.lines||[]).forEach(l=>{if(short&&+l.acc===+short.id)posted.push({closing:e.closing||0,date:e.date,src:src,acc5950:true,amt:(+l.dr||0)+(+l.cr||0)})});
    });
    const bad=closings.filter(c=>!posted.some(p=>(+p.closing===+c.id)||(String(p.date||'').slice(0,10)===String(c.date||'').slice(0,10)&&Math.abs((p.amt||0)-Math.abs(+c.cashDiff))<0.01)));
    return {shortageAccount:short?short.code+' '+short.name:'(مفقود)',closings:closings.length,posted:posted.length,violations:bad.length,bad:bad.map(c=>({id:c.id,date:c.date,diff:c.cashDiff}))};
  })()`);
} finally { app.close(); }
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  console.log('فحص قيود عجز/زيادة الوردية: حساب ' + out.shortageAccount + ' · إقفالات بفرق ' + out.closings + ' · قيود مرحّلة ' + out.posted + ' · مخالفات ' + out.violations);
  out.bad.forEach((b) => console.log('  ✗ إقفال ' + b.id + ' بتاريخ ' + b.date + ' بفرق ' + b.diff + ' بدون قيد'));
}
process.exit(out.violations);
