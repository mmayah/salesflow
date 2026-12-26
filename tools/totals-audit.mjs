#!/usr/bin/env node
/* 0.36.289: بوابة الإجماليات — في أي تقرير فيه سطر إجمالي، الإجمالي لازم يساوي مجموع السطور المطبوعة فوقه.
   العيب اللي بتمنعه: الميزانية تطبع 8,637,501 وسطورها تجمع 8,437,501 فتبان متوازنة وهي مش متطابقة.
   الاستخدام: node tools/totals-audit.mjs [--routes=acc-sheet,acc-trial,acc-income,reports] [--months=2026-09,2026-10,2026-11,2026-12] [--json]
   exit code = عدد الإجماليات اللي مش مطابقة (0 = سليم) */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const JSON_OUT = process.argv.includes('--json');
const ROUTES = arg('routes', 'acc-sheet,acc-trial,acc-income,reports,acc-aging,accounts,stock,claims,insurance,materials,pharmacy').split(',');
const MONTHS = arg('months', '2026-09,2026-10,2026-11,2026-12').split(',').filter(Boolean);
/* صفوف «= صافي …» معادلات طرح مش جمع — بتتحقق في مكانها */
const TOTRE = /^(إجمالي|الإجمالي|المجموع|جمع السطور|صافي الإجمالي)/;
const SKIPCOL = /النسبة|العمر|%|التاريخ|الوقت/;
const num = (t) => { const m = String(t || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/-?[\d,]+(?:\.\d+)?/); return m ? +m[0].replace(/,/g, '') : null; };

const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
const bad = []; const checked = [];
try {
  await app.seed('admin');
  for (const route of ROUTES) {
    for (const m of MONTHS) {
      await app.hash(route); await sleep(1500);
      if (MONTHS.length) { try { await app.ev(`(function(){if(typeof repSet==='function')repSet('${m}');return 1})()`); await sleep(1200); } catch (e) { } }
      const tables = await app.ev(`(function(){
        const out=[];
        document.querySelectorAll('#app table.ptbl').forEach((tb,ti)=>{
          const rows=[...tb.querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>(td.textContent||'').trim()));
          if(rows.length<3) return;
          out.push({ti:ti, rows:rows});
        });
        return out})()`);
      for (const t of tables) {
        const rows = t.rows;
        const last = rows[rows.length - 1];
        if (!last || !TOTRE.test(String(last[0] || ''))) continue;
        const heads = rows[0] || [];
        const body = rows.slice(1, rows.length - 1);
        const cols = last.length;
        for (let c = 1; c < cols; c++) {
          if (SKIPCOL.test(String(heads[c] || ''))) continue;
          const tot = num(last[c]);
          if (tot == null) continue;
          let sum = 0, any = false;
          for (const r of body) {
            if (TOTRE.test(String(r[0] || ''))) continue;
            const v = num(r[c]);
            if (v == null) continue;
            any = true; sum += v;
          }
          if (!any) continue;
          sum = Math.round(sum * 100) / 100;
          checked.push({ route, month: m, table: t.ti, head: String(heads[c] || ''), total: tot, sum });
          if (Math.abs(sum - tot) > 0.011) bad.push({ route, month: m, table: t.ti, col: String(heads[c] || ('#' + c)), label: String(last[0] || ''), total: tot, sum: sum, diff: Math.round((tot - sum) * 100) / 100 });
        }
      }
    }
  }
} finally { app.close(); }

if (JSON_OUT) console.log(JSON.stringify({ checked: checked.length, bad, all: checked }, null, 1));
else {
  console.log('فحص الإجماليات: ' + checked.length + ' إجمالي · مش مطابق: ' + bad.length);
  bad.slice(0, 30).forEach((b) => console.log('  ✗ #' + b.route + ' ' + b.month + ' · ' + b.label + ' · عمود ' + b.col + ' · الإجمالي ' + b.total + ' · جمع السطور ' + b.sum + ' · الفرق ' + b.diff));
}
process.exit(bad.length);
