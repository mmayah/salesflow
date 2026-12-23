#!/usr/bin/env node
/* 0.36.252: فحص «الدور × شاشاته» — كل صفحة ممنوحة لدور لازم تفتح فعلًا.
   العيب اللي بيمنعه: شاشة زي «التمريض» تبقى في قائمة الدور وتطلعله رسالة صلاحية أو 404.
   الاستخدام: node tools/role-routes-audit.mjs [--json]
   exit code = عدد الشاشات اللي اتقفلت على دورها */
import fs from 'node:fs';
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
const AS_JSON = process.argv.includes('--json');

/* مصفوفة الأدوار من نفس ملف البرنامج */
function extractObj(name) {
  const re = new RegExp('const\\s+' + name + '\\s*=\\s*\\{');
  const m = re.exec(src);
  if (!m) return {};
  let i = m.index + m[0].length, depth = 1, start = i;
  while (i < src.length && depth > 0) { const ch = src[i]; if (ch === '{') depth++; else if (ch === '}') depth--; i++; }
  const body = src.slice(start, i - 1);
  const out = {};
  for (const mm of body.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*\{([\s\S]*?)\}\s*,?\s*(?=[A-Za-z_$][\w$]*\s*:|\s*$)/g)) {
    const pages = /pages\s*:\s*\[([^\]]*)\]/.exec(mm[2]);
    if (pages) out[mm[1]] = pages[1].split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  }
  return out;
}
const ROLES = extractObj('ROLES');
const USER_OF = { nurse: 'nurse', cashier: 'cashier', doctor: 'doctor', lab: 'lab', radiology: 'radiology', pharmacist: 'pharmacy', reception: 'reception1', fin: 'finance', purch: 'admin', hr: 'admin', quality: 'admin', maint: 'admin', claims: 'admin', nurse_mgr: 'nurse' };
const DENY = ['ليست من صلاحيات', 'الصفحة غير موجودة'];

const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1];
const ROLES2 = ONLY ? Object.fromEntries(Object.entries(ROLES).filter(([k]) => ONLY.split(',').includes(k))) : ROLES;

const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const rows = [];
const fails = [];
try {
  for (const [role, pages] of Object.entries(ROLES2)) {
    if (!pages.length) continue;                       /* admin/dev: كل حاجة */
    /* مستخدم فحص اصطناعي بدور حقيقي وصلاحيات من ROLES نفسها:
       الفحص بيقيس «هل كل شاشة في قائمة الدور تفتح له» بلا ما يعتمد على مستخدم تجريبي */
    const un = 'zz_' + role;
    await app.seed(USER_OF[role] || 'admin');
    await app.ev('(function(){const U=JSON.parse(localStorage.getItem("nahhas.users")||"{}");'
      + 'U.users=(U.users||[]).filter(x=>x.u!==' + JSON.stringify(un) + ');'
      + 'U.users.push({u:' + JSON.stringify(un) + ',name:' + JSON.stringify(un) + ',role:' + JSON.stringify(role) + ',salt:"x",hash:"x",disabled:false,pv:"0.36.252",'
      + 'perm:{pages:' + JSON.stringify(pages) + ',acts:[]}});'
      + 'localStorage.setItem("nahhas.users",JSON.stringify(U));'
      + 'localStorage.setItem("nahhas.session",JSON.stringify({u:' + JSON.stringify(un) + ',t:Date.now()}));return 1})()');
    await app.nav(pages[0]);
    await sleep(1300);
    for (const p of pages) {
      await app.hash(p);
      await sleep(320);
      let txt = '';
      try { txt = await app.ev("(function(){const a=document.querySelector('#app')||document.body;return (a.innerText||'')})()"); } catch (e) { continue; }
      const bad = DENY.find((d) => txt.indexOf(d) >= 0);
      rows.push({ role, page: p, ok: !bad, why: bad || '' });
      if (bad) fails.push({ role, page: p, why: bad });
    }
  }
} finally { app.close(); }

if (AS_JSON) console.log(JSON.stringify({ checked: rows.length, failed: fails.length, roles: Object.keys(ROLES).length, fails, rows }, null, 1));
else {
  console.log('فحص الدور × شاشاته: ' + rows.length + ' شاشة على ' + new Set(rows.map((r) => r.role)).size + ' دور');
  console.log('شاشات اتقفلت على دورها: ' + fails.length);
  fails.forEach((f) => console.log('  ✗ ' + f.role + ' → #' + f.page + ' (' + f.why + ')'));
  const byRole = {};
  rows.forEach((r) => { byRole[r.role] = byRole[r.role] || { n: 0, bad: 0 }; byRole[r.role].n++; if (!r.ok) byRole[r.role].bad++; });
  console.log('  ' + Object.entries(byRole).map(([k, v]) => k + ' ' + (v.n - v.bad) + '/' + v.n).join(' · '));
}
process.exit(fails.length);
