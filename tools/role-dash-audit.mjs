#!/usr/bin/env node
/* 0.36.264: فحص آلي لكل لوحات الأدوار — الشاشة تترسم للآخر، مفيش خطأ JS،
   وفيه عناصر بعد الكروت (جدول أو أزرار). أي دور لوحته ناقصة = فشل.
   الاستخدام: node tools/role-dash-audit.mjs [--json] */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const USERS = ['admin', 'cashier', 'finance', 'lab', 'nurse', 'nurse_mgr', 'pharmacy', 'radiology',
  'reception1', 'doctor', 'purch', 'hr', 'quality', 'maint', 'claims', 'user'];
const rows = [];
for (const u of USERS) {
  const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
  const errs = [];
  try {
    await app.seed(u); await app.nav(''); await sleep(2300);
    const r = await app.ev(`(function(){
      const t=document.body.innerText;
      const stuck=/جارٍ استكمال الشاشة|بيكمّل الشاشة/.test(t);
      const cards=document.querySelectorAll('.card').length;
      const after=document.querySelectorAll('.sec,table,.ptbl,.fbtns,button.add').length;
      return {hash:location.hash,cards:cards,after:after,stuck:stuck,len:t.length};
    })()`);
    await sleep(400);
    r.exceptions = (app.exceptions || []).slice(0, 3);
    rows.push({ user: u, ...r, ok: !r.stuck && r.after > 0 && (r.exceptions || []).length === 0 });
  } catch (e) {
    rows.push({ user: u, ok: false, error: String(e.message || e).slice(0, 160) });
  } finally { app.close(); }
}
const bad = rows.filter((r) => !r.ok);
if (process.argv.includes('--json')) console.log(JSON.stringify({ roles: rows.length, failed: bad.length, rows }, null, 1));
else {
  console.log('فحص لوحات الأدوار: ' + rows.length + ' دور · فاشل: ' + bad.length);
  rows.forEach((r) => console.log((r.ok ? '  ✓ ' : '  ✗ ') + r.user + ' — ' + (r.hash || '') + ' · كروت ' + (r.cards ?? '—') + ' · عناصر بعد الكروت ' + (r.after ?? '—') + (r.stuck ? ' · الشاشة واقفة' : '') + ((r.exceptions || []).length ? ' · خطأ: ' + r.exceptions.join(' | ') : '') + (r.error ? ' · ' + r.error : '')));
}
process.exit(bad.length);
