#!/usr/bin/env node
/* 0.36.288: بوابة التاريخ — أي تاريخ يظهر للمستخدم لازم dd/mm/yyyy، مش ISO (YYYY-MM-DD).
   الاستخدام:
     node tools/date-audit.mjs                 فحص كل الشاشات بحساب المدير
     node tools/date-audit.mjs --routes=activity,ct,accounts
     node tools/date-audit.mjs --json
   exit code = عدد المواضع الظاهرة (0 = سليم)
   ملاحظة: قيم <input type=date> مش نص ظاهر — مش محسوبة. */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const JSON_OUT = process.argv.includes('--json');
const ROUTES_ONLY = (() => { const v = arg('routes', ''); return v ? v.split(',') : null; })();
const ISO = /\b(19|20)\d{2}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?\b/;

const appSrc = (await import('node:fs')).readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
const routes = new Set();
for (const m of appSrc.matchAll(/route\s*===\s*'([^']+)'/g)) routes.add(m[1]);
for (const m of appSrc.matchAll(/route\.indexOf\('([^']+)'\)\s*===\s*0/g)) routes.add(m[1] + '1');
for (const m of appSrc.matchAll(/route\.startsWith\('([^']+)'\)/g)) routes.add(m[1] + '1');
for (const m of appSrc.matchAll(/\/\^([a-z]+)-/g)) routes.add(m[1] + '-1');
const tabs = /const TABS\s*=\s*\{([\s\S]*?)\n\};/.exec(appSrc);
if (tabs) for (const m of tabs[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) routes.add(m[1]);
let list = [...routes].sort();
if (ROUTES_ONLY) list = list.filter((r) => ROUTES_ONLY.includes(r));

const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const hits = [];
try {
  const ROLES_LIST = (arg('roles','admin') === 'all')
    ? ['admin','doctor','radiology','lab','cashier','finance','nurse','nurse_mgr','pharmacist','reception','purch','hr','quality','maint','claims','user']
    : arg('roles','admin').split(',');
  for (const role of ROLES_LIST) {
  const USERS={admin:'admin',doctor:'doctor',radiology:'radiology',lab:'lab',cashier:'cashier',finance:'finance',nurse:'nurse',nurse_mgr:'nurse_mgr',pharmacist:'pharmacy',reception:'reception1',purch:'purch',hr:'hr',quality:'quality',maint:'maint',claims:'claims',user:'user'};
  await app.seed(USERS[role] || role);
  await app.nav('today');
  await sleep(1200);
  const _walk = (role==='admin') ? list : list.filter(r=>['today','orders','rad','lab','patients','queue','invoices','pharmacy','stock','nursing','inpatient','accounts','reception','reports','board','ct','shield','acc-sheet','activity','audit'].includes(r));
  for (const r of _walk) {
    await app.hash(r);
    await sleep(r === 'today' || r === 'ct' ? 700 : 320);
    let txt = '';
    try {
      txt = await app.ev("(function(){const a=document.body;"
        + "const t=a.innerText||'';"
        + "const at=[...document.querySelectorAll('[title],[aria-label],[placeholder]')].map(e=>[e.getAttribute('title'),e.getAttribute('aria-label'),e.getAttribute('placeholder')].filter(Boolean).join(' ')).join(' ');"
        + "return t+' '+at})()");
    } catch (e) { continue; }
    if (!txt) continue;
    if (txt.indexOf('الصفحة غير موجودة') >= 0) continue;
    const flat = txt.replace(/\s+/g, ' ');
    if (ISO.test(flat)) {
      const m = ISO.exec(flat);
      hits.push({ role: role, route: r, found: m[0], ctx: flat.slice(Math.max(0, m.index - 60), m.index + 40) });
    }
  }
  }
} finally { app.close(); }

if (JSON_OUT) console.log(JSON.stringify({ routes: list.length, hits: hits.length, bad: hits }, null, 1));
else {
  console.log('فحص التاريخ: ' + list.length + ' شاشة · تواريخ ISO ظاهرة: ' + hits.length);
  hits.forEach((h) => console.log('  ✗ #' + h.route + ' — ' + h.found + ' — ' + h.ctx));
}
process.exit(hits.length);
