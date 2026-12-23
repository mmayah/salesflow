#!/usr/bin/env node
/* 0.36.264: ممنوع معرّف رقمي لدكتور يظهر للمستخدم في شاشة أو مطبوع.
   بيمشي على الشاشات ويدوّر على أنماط زي «الدكتور: ١» / «الطبيب المعالج : 2».
   exit code = عدد المواضع */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const ROUTES = (process.argv.find((a) => a.startsWith('--routes=')) || '').split('=')[1];
const list = ROUTES ? ROUTES.split(',') : ['inpatient','adm-1','adm-2','nursing','board','pharmacy','dispense','rxs','rx-1','lab','rad','orders','order-1','queue','patient-1','er'];
const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const hits = [];
try {
  await app.seed('admin'); await app.nav(list[0]); await sleep(2200);
  for (const r of list) {
    await app.hash(r); await sleep(800);
    const d = await app.ev("(function(){const t=document.body.innerText;"
      + "const re=/(الدكتور|الطبيب المعالج|دكتور)\\s*:?\\s*([0-9٠-٩]{1,3})(?![0-9])/g;const out=[];let m;"
      + "while((m=re.exec(t)))out.push(m[0]);return out})()");
    d.forEach((x) => hits.push({ route: r, text: x }));
  }
} finally { app.close(); }
if (process.argv.includes('--json')) console.log(JSON.stringify({ routes: list.length, hits: hits.length, bad: hits }, null, 1));
else {
  console.log('فحص معرّف الدكتور الرقمي: ' + list.length + ' شاشة · مواضع: ' + hits.length);
  hits.forEach((h) => console.log('  ✗ #' + h.route + ' — ' + h.text));
}
process.exit(hits.length);
